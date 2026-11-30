# Copilot & Power Platform AI Radar (Zero-Key Edition)

Een **100% gratis, sleutelvrije** webapplicatie die elke 14 dagen automatisch de officiële Microsoft Roadmap én officiële Microsoft-blogs naloopt over een **strikt 14-dagen venster** vanaf het draaimoment — **zonder API keys, zonder service accounts en zonder creditcard**.

## Officiële Microsoft-bronnen die bij elke run worden gescand

### 1. Unified Microsoft Roadmap API (`releasecommunications/api/v1/m365`)
- **M365 Copilot & Microsoft Agent 365**
- **Microsoft Copilot Studio**
- **Power Platform AI** (*Power Automate*, *Power Apps*, *Power Pages*, *Dataverse*, *Power Platform Governance*)
- Neemt strikt **nieuwe Roadmap-toevoegingen** (`created` in de afgelopen 14 dagen) en **nieuwe uitrollen/lanceringen** (`Rolling out` / `Launched` in de afgelopen 14 dagen) mee.

### 2. Officiële Microsoft Blogs (RSS + directe HTML-kaartscanners)
- `https://www.microsoft.com/en-us/copilot/blog/` (+ RSS)
- `https://www.microsoft.com/en-us/copilot/blog/copilot-studio/` (+ RSS)
- `https://www.microsoft.com/en-us/copilot/blog/copilot-studio/search/?s=&sort-by=newest-oldest` (+ Search RSS)
- `https://techcommunity.microsoft.com/category/microsoft-copilot/blog/microsoft-copilot-blog` (+ Tech Community Boards `microsoft-copilot-blog` & `copilot-studio-blog`)
- `https://www.microsoft.com/en-us/power-platform/blog/it-professionals/`
- `https://www.microsoft.com/en-us/power-platform/blog/feed/` (incl. *Power Automate*, *Power Apps*, *Microsoft 365* & *Dynamics 365* feeds)

---

## Lokaal starten

```bash
npm install
npm run sync   # Scant live de afgelopen 14 dagen aan Roadmap- en Blog-updates
npm run dev    # Start de webapp lokaal
```
