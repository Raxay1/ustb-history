"""校史问答服务器 — 静态文件 + DeepSeek 代理"""
import http.server, json, urllib.request, socketserver

PORT = 8080

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/api/chat':
            try:
                length = int(self.headers.get('Content-Length', 0))
                raw = self.rfile.read(length)
                try: body = json.loads(raw.decode('utf-8'))
                except: body = json.loads(raw.decode('gbk'))

                api_key = body.get('api_key', '')
                question = body.get('message', '')
                history = body.get('history', [])
                session_id = body.get('session_id', 'default')

                # The frontend already builds the complete prompt with RAG context
                # Check if frontend sent full messages array
                if 'messages' in body:
                    ds_body = {k: v for k, v in body.items() if k not in ('api_key', 'session_id')}
                else:
                    ds_body = {
                        'model': 'deepseek-chat',
                        'messages': [{'role': 'user', 'content': question}],
                        'stream': True,
                        'temperature': 0.3,
                        'max_tokens': 1024
                    }

                req = urllib.request.Request(
                    'https://api.deepseek.com/chat/completions',
                    data=json.dumps(ds_body).encode('utf-8'),
                    headers={
                        'Content-Type': 'application/json; charset=utf-8',
                        'Authorization': f'Bearer {api_key}'
                    }
                )
                resp = urllib.request.urlopen(req)
                self.send_response(200)
                self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                while True:
                    chunk = resp.read(8192)
                    if not chunk: break
                    self.wfile.write(chunk)
            except Exception as e:
                self.send_response(500)
                self.end_headers()
                self.wfile.write(str(e).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.end_headers()

print(f'校史问答: http://127.0.0.1:{PORT}')
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', PORT), Handler) as httpd:
    try: httpd.serve_forever()
    except KeyboardInterrupt: print('\n已停止')
