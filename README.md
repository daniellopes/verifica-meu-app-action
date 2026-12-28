# Verifica Meu App para GitHub Actions

Analisa um site, API ou webhook e interrompe o fluxo se a nota ficar abaixo do mínimo.

```yaml
permissions: {}

jobs:
  verificar:
    runs-on: ubuntu-latest
    steps:
      - uses: daniellopes/verifica-meu-app-action@v1
        with:
          url: https://teste.seu-app.com.br
          min-score: 80
          api-key: ${{ secrets.VERIFICA_API_KEY }}
```

1. No [Verifica Meu App](https://www.verificameuapp.com.br), abra **Integrações** e crie uma chave de API (plano PRO).
2. No GitHub, abra **Settings → Secrets and variables → Actions** e salve a chave como `VERIFICA_API_KEY`.
3. Crie o arquivo `.github/workflows/verifica.yml` com o exemplo acima.

| Entrada | Padrão | Descrição |
|---|---|---|
| `url` | | Endereço público a analisar |
| `api-key` | | Chave de API |
| `target-type` | `SITE` | `SITE`, `API` ou `WEBHOOK` |
| `min-score` | `80` | Nota mínima |
| `timeout-seconds` | `180` | Espera máxima |

Saídas: `score` e `report-url`.
