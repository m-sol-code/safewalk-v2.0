
const http = require('http');
console.log("Starting test server on 5002");
http.createServer((req, res) => {
  res.writeHead(200);
  res.end('Hello');
}).listen(5002, () => {
  console.log("Test server listening on 5002");
});
