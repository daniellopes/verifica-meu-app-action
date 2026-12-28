import { appendFileSync } from 'node:fs';

const POLL_MS = 5000;
const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim();
// Text from the API goes into workflow commands, where line breaks and % have a meaning.
const escape = (text) => String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const markdown = (text) => String(text).replace(/[\r\n]+/g, ' ').replace(/[\\`*_[\]<>|]/g, '\\$&');
const append = (variable, text) => process.env[variable] && appendFileSync(process.env[variable], `${text}\n`);

function number(name, max) {
    const value = Number(input(name));
    if (input(name) === '' || !Number.isInteger(value) || value < 0 || value > max) throw new Error(`${name} deve ser um número inteiro de 0 a ${max}.`);
    return value;
}

async function call(path, init = {}) {
    const response = await fetch(new URL(path, input('api-url')), {
        ...init,
        redirect: 'error',
        headers: { Authorization: `Bearer ${input('api-key')}`, 'Content-Type': 'application/json', 'User-Agent': 'verifica-meu-app-action' },
        signal: AbortSignal.timeout(30_000),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) {
        throw Object.assign(new Error(body?.error?.message ?? `O serviço respondeu com o código ${response.status}.`), { temporary: response.status >= 500 || response.status === 429 });
    }
    return body;
}

async function main() {
    if (!input('api-key')) throw new Error('api-key está vazia. Crie o secret VERIFICA_API_KEY no repositório.');
    console.log(`::add-mask::${input('api-key')}`);
    if (new URL(input('api-url')).protocol !== 'https:' && new URL(input('api-url')).hostname !== 'localhost') throw new Error('api-url deve usar https.');
    const minimum = number('min-score', 100);
    const deadline = Date.now() + number('timeout-seconds', 1800) * 1000;

    let scan = await call('/api/v1/scans', { method: 'POST', body: JSON.stringify({ url: input('url'), targetType: input('target-type').toUpperCase() }) });
    console.log(`Análise iniciada: ${escape(scan.reportUrl)}`);
    while (scan.status === 'pending' || scan.status === 'running') {
        if (Date.now() > deadline) throw new Error('A análise não terminou no tempo esperado.');
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        try {
            scan = await call(`/api/v1/scans/${encodeURIComponent(scan.id)}`);
        } catch (error) {
            // One lost answer while waiting is not a failed analysis.
            if (error.temporary === false) throw error;
        }
    }
    if (scan.status !== 'completed') throw new Error('Não foi possível analisar o endereço. Confira se ele está no ar.');

    append('GITHUB_OUTPUT', `score=${Number(scan.score)}`);
    append('GITHUB_OUTPUT', `report-url=${new URL(scan.reportUrl).href}`);
    const problems = scan.issues.filter((issue) => issue.severity !== 'low');
    append('GITHUB_STEP_SUMMARY', [
        `## Verifica Meu App: ${Number(scan.score)}/100`,
        `Nota mínima: ${minimum}. [Ver o relatório completo](${new URL(scan.reportUrl).href})`,
        ...problems.map((issue) => `- **${markdown(issue.title)}**: ${markdown(issue.recommendation)}`),
    ].join('\n\n'));
    for (const issue of problems) console.log(`::warning::${escape(issue.title)}`);

    if (scan.score < minimum) throw new Error(`Nota ${scan.score}, abaixo do mínimo de ${minimum}. Relatório: ${scan.reportUrl}`);
    console.log(`Nota ${scan.score}. Mínimo de ${minimum} atingido.`);
}

main().catch((error) => {
    console.log(`::error::${escape(error.message)}`);
    process.exitCode = 1;
});
