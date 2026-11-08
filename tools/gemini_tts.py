#!/usr/bin/env python3
"""Generate single-speaker Gemini TTS WAV; never print credentials or response bodies."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request
import wave

ROOT = Path(__file__).resolve().parent.parent
BASE = 'https://generativelanguage.googleapis.com/v1beta/'

def config():
    values = {}
    path = ROOT / '.env'
    if path.exists():
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            m = re.match(r'^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$', line)
            if m:
                value = m.group(2)
                if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                    value = value[1:-1]
                values[m.group(1)] = value
    # Explicit .env settings take precedence; fallback supports inherited environment.
    def get(name):
        return values.get(name, '').strip() or os.environ.get(name, '').strip()
    key = get('GEMINIAPIKEY') or get('GEMINI_API_KEY')
    return key, get('GEMINI_TTS_MODEL') or 'gemini-3.8-flash-tts', get('GEMINI_TTS_VOICE') or 'Puck'

def request(path, key, payload=None):
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode('utf-8')
    req = urllib.request.Request(BASE + path, data=body, headers={
        'x-goog-api-key': key, 'Content-Type': 'application/json',
    })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=120) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            # Do not expose raw response body, URL, headers, or credential.
            print(f'Erro HTTP {exc.code} (tentativa {attempt + 1}/3).', file=sys.stderr)
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise RuntimeError('A API recusou ou não concluiu a solicitação.') from None
        except (urllib.error.URLError, TimeoutError, OSError):
            print(f'Falha de conexão (tentativa {attempt + 1}/3).', file=sys.stderr)
            if attempt == 2:
                raise RuntimeError('Não foi possível conectar à API do Google.') from None
        time.sleep(2 ** attempt)

def main():
    parser = argparse.ArgumentParser(description='Gerar WAV de um texto usando Gemini TTS.')
    parser.add_argument('text', nargs='?', type=Path, help='Arquivo de texto UTF-8')
    parser.add_argument('output', nargs='?', type=Path, help='Arquivo WAV de saída')
    parser.add_argument('--style', help='Orientação de interpretação vocal')
    parser.add_argument('--check', action='store_true', help='Verifica acesso ao modelo sem gerar áudio')
    parser.add_argument('--voice', help='Voz pré-definida (substitui GEMINI_TTS_VOICE)')
    args = parser.parse_args()
    key, model, voice = config()
    if args.voice:
        if not re.fullmatch(r'[A-Za-z]+', args.voice):
            raise RuntimeError('Nome de voz inválido.')
        voice = args.voice
    print(f'Chave configurada: {"sim" if key else "não"}; modelo: {model}; voz: {voice}')
    if not key:
        raise RuntimeError('Configure GEMINIAPIKEY ou GEMINI_API_KEY no .env local.')
    if not re.fullmatch(r'[A-Za-z0-9._-]+', model):
        raise RuntimeError('Nome de modelo inválido.')
    if args.check:
        result = request('models/' + model, key)
        print('Modelo acessível:', result.get('name', '(sem nome)'))
        return
    if args.text is None or args.output is None:
        parser.error('informe o arquivo de texto e o arquivo WAV de saída')
    if args.output.suffix.lower() != '.wav':
        raise RuntimeError('A saída deve ter extensão .wav.')
    text = args.text.read_text(encoding='utf-8-sig').strip()
    if not text:
        raise RuntimeError('O arquivo de texto está vazio.')
    if model.startswith('gemini-3.8-'):
        content = {'type': 'text', 'text': text}
        if args.style:
            content['annotations'] = [{'type': 'speech_metadata', 'style': args.style}]
        payload = {'model': model, 'input': [{'type': 'user_input', 'content': [content]}],
                   'response_format': {'type': 'audio'},
                   'generation_config': {'speech_config': [{'voice': voice}]}}
        result = request('interactions', key, payload)
        audio = [item for step in result.get('steps', []) if step.get('type') == 'model_output'
                 for item in step.get('content', []) if item.get('type') == 'audio' and item.get('data')]
        if not audio:
            raise RuntimeError('A API não retornou áudio.')
        raw = base64.b64decode(audio[-1]['data'], validate=True)
    else:
        prompt = (args.style + '\n\n' if args.style else '') + text
        payload = {'contents': [{'parts': [{'text': prompt}]}],
                   'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {
                       'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
        result = request('models/' + model + ':generateContent', key, payload)
        parts = [p for c in result.get('candidates', []) for p in c.get('content', {}).get('parts', [])
                 if p.get('inlineData', {}).get('data')]
        if not parts:
            raise RuntimeError('A API não retornou áudio.')
        data = parts[-1]['inlineData']
        raw = base64.b64decode(data['data'], validate=True)
        mime = data.get('mimeType', '')
        if not raw.startswith(b'RIFF'):
            if not mime.lower().startswith('audio/l16'):
                raise RuntimeError('Formato de áudio retornado desconhecido.')
            match = re.search(r'rate=(\d+)', mime)
            rate = int(match.group(1)) if match else 24000
            stream = io.BytesIO()
            with wave.open(stream, 'wb') as wav:
                wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(rate); wav.writeframes(raw)
            raw = stream.getvalue()
    with wave.open(io.BytesIO(raw), 'rb') as wav:
        duration = wav.getnframes() / wav.getframerate()
        print(f'Áudio: {duration:.2f}s, {wav.getframerate()} Hz, {wav.getnchannels()} canal(is).')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(raw)
    print(f'WAV salvo: {args.output}')

if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, ValueError, wave.Error, json.JSONDecodeError) as exc:
        print(f'Erro: {exc}', file=sys.stderr)
        sys.exit(1)
