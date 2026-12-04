// Dependency-free Windows launcher when Python is unavailable.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const allowed = new Map([
  ['/', ['index.html','text/html']], ['/index.html',['index.html','text/html']],
  ...['app.js','engine.js','guides.js'].map(name=>['/'+name,[name,'text/javascript']]),
  ['/style.css',['style.css','text/css']], ['/news.json',['news.json','application/json']]
]);
const server = createServer(async (req,res)=>{
  if(req.method==='POST' && req.url==='/ocr') {
    res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'});
    res.end('OCR requires Python and Tesseract. Start server.py.'); return;
  }
  const asset=allowed.get(req.url);
  if(req.method!=='GET' || !asset){res.writeHead(404);res.end();return;}
  try {
    const body=await readFile(new URL(asset[0],import.meta.url));
    res.writeHead(200,{'Content-Type':asset[1]+'; charset=utf-8','Cache-Control':'no-store'});
    res.end(body);
  } catch {res.writeHead(404);res.end();}
});
server.on('error',error=>{console.error(error.message);process.exitCode=1;});
server.listen(8765,'127.0.0.1',()=>console.log('http://127.0.0.1:8765/'));
