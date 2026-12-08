# EcoVitals 2.0 — premium visual refresh and voice reply polish

## Outcome
Apply the uploaded midnight-blue and cyan glass dashboard reference consistently across EcoVitals while preserving its existing routes, data, integrations, and safety behavior. Also complete the pending text-versus-voice answer style and wake-word-only response without changing Groq configuration.

## Work
1. Replace the conflicting theme overrides with one coherent semantic midnight/navy-and-cyan token system. Make dark mode the default while retaining the existing theme toggle and saved choice; refine glass panels, chart surfaces, navigation, background lighting, focus states, and reduced-motion behavior.
2. Refine the shared app shell and home dashboard to match the reference’s compact glass sidebar, clear top area, quick actions, and varied card grid. Show only real logged measurements, personal-baseline status, and supported room temperature/humidity; never show invented readings or a fabricated profile.
3. Apply the visual system across Vitals, Insights, Timeline, AI Assistant, Smart Aid, and the protected Emergency Console without replacing their existing workflows. Preserve accurate messaging for simulated watch connectivity and unconfirmed emergency department routing.
4. Add a Settings page and sidebar entry using only supported options and truthful capability/privacy information. Do not invent profile, notification, or connected-device controls that the app does not currently provide.
5. Keep the existing Groq `openai/gpt-oss-120b` integration and key configuration. Add a validated text/voice response mode: text replies remain medium-length; voice replies are 1–3 short spoken sentences. Have Hands-Free Mode send voice mode and the Assistant page send the correct mode for typed versus spoken questions. Give a wake-word-only utterance a brief spoken invitation while keeping its command armed.
6. Ensure each content page has complete, unique title/description and social metadata. Verify the dashboard, key page interactions, mobile layout, and preview/build diagnostics; fix errors introduced by the work.

## Technical details
- Keep baseline calculations, pattern detection, Demo Mode, local logging, BMI, chart data, voice transcription, emergency logging/security, and responder authorization unchanged except for the requested assistant prompt-mode input.
- Reuse the current TanStack Start routes, Eco data provider, chart components, shadcn controls, and semantic CSS tokens. No new backend schema or secret changes are planned.
- The current project has no settings route or persisted notification/profile/device preferences. The new page will expose existing theme/voice/privacy information and mark unavailable capabilities honestly rather than simulating settings.
