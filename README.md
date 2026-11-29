# Copilot & Power Platform AI Radar (Zero-Key Edition)

Een **100% gratis, sleutelvrije** webapplicatie die elke 14 dagen automatisch alle officiële Microsoft-bronnen naloopt en publiceert — **zonder API keys, zonder service accounts en zonder creditcard**.

## Officiële Microsoft-bronnen die automatisch worden gecontroleerd
1. **M365 Copilot**:
   - Official Microsoft 365 Copilot Blog (Tech Community RSS)
   - Official Microsoft 365 Roadmap RSS (gefilterd op Copilot & Agents)
2. **Copilot Studio**:
   - Official Microsoft Learn Copilot Studio Documentation & Release Notes RSS
   - Copilot Studio aankondigingen uit de officiële Microsoft productblogs
3. **Power Platform AI**:
   - Microsoft Power Platform Blog RSS
   - Microsoft Power Automate Blog RSS
   - Microsoft Power Apps Blog RSS
   *(Strikt gefilterd op AI-termen: Copilot, AI Builder, Generative AI, Agent, Autonomous, Prompt, GPT, MCP)*
4. **Microsoft Learn Docs**:
   - Officiële Microsoft Learn documentatie-updates (`learn.microsoft.com/api/search/rss`) rondom M365 Copilot, Copilot Studio, Power Automate Copilot en AI Builder.

---

## Lokaal starten

```bash
npm install
npm run sync   # Haalt live de nieuwste officiële Microsoft RSS & Learn updates op
npm run dev    # Start de webapp lokaal
```

## Gratis & automatisch live zetten op GitHub Pages (0 keys nodig!)

1. Maak een nieuwe repository aan op [github.com/new](https://github.com/new) (bijv. `copilot-ai-radar`).
2. Push deze map naar `main`:
   ```bash
   git remote add origin https://github.com/<jouw-gebruikersnaam>/copilot-ai-radar.git
   git push -u origin main
   ```
3. Zet op GitHub onder **Settings → Pages → Build and deployment → Source** de optie op **GitHub Actions**.
4. Klaar! De workflow `.github/workflows/biweekly-sync.yml` haalt direct én daarna automatisch **elke 14 dagen** (`0 8 */14 * *`) alle officiële Microsoft-updates op, bouwt de site en zet hem live op `https://<jouw-gebruikersnaam>.github.io/copilot-ai-radar/`.
