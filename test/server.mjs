// Stands in for the service, so the action can be tested without a real key.
import { createServer } from 'node:http';

let reads = 0;
const scan = (status) => ({
    id: 'teste',
    status,
    score: status === 'completed' ? 72 : null,
    issues: status === 'completed' ? [{ severity: 'high', title: 'Exemplo', recommendation: 'Corrija o exemplo.' }] : null,
    reportUrl: 'https://www.verificameuapp.com.br/dashboard/scans/teste',
});

createServer((request, response) => {
    const send = (status, body) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    if (request.headers.authorization !== 'Bearer chave-de-teste') return send(401, { error: { message: 'Chave de API ausente ou inválida.' } });
    if (request.method === 'POST') return send(202, scan('pending'));
    send(200, scan(++reads % 2 ? 'running' : 'completed'));
}).listen(8787);
