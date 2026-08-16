# EcoVitals Personal Pattern

You are working on an existing project called EcoVitals. I am uploading the current EcoVitals ZIP.

IMPORTANT:

Do NOT rebuild the project from scratch.

First inspect the entire existing codebase, understand its architecture, routes, components, styling, data flow, and existing features. Preserve working functionality unless I explicitly ask you to remove or replace it.

The goal is to transform EcoVitals into a polished competition-level prototype for InnoNation.

CORE PRODUCT CONCEPT:

EcoVitals should evolve from a normal health dashboard into a PERSONAL HEALTH PATTERN & EARLY-WARNING SYSTEM.

The key idea is:

COLLECT DATA

→ LEARN THE USER'S PERSONAL BASELINE

→ DETECT SIGNIFICANT CHANGES

→ EXPLAIN WHAT CHANGED

→ PROVIDE SAFE, NON-DIAGNOSTIC NEXT STEPS

→ RECHECK THE PATTERN OVER TIME

This must NOT be presented as a disease diagnosis system.

It should identify unusual changes from a user's own historical baseline and clearly communicate uncertainty.

==================================================

1. FIRST: AUDIT THE EXISTING PROJECT

==================================================

Before making major changes:

- Inspect the complete uploaded project.

- Identify the current framework and architecture.

- Identify all existing pages/routes.

- Identify all existing components.

- Identify the current dashboard.

- Identify existing health tracking features.

- Identify the existing AI assistant.

- Identify Smart Aid/emergency functionality.

- Identify existing data storage/state management.

- Identify reusable components.

- Identify existing styling/design system.

- Identify anything that is already good and should be preserved.

Do not unnecessarily replace existing components.

After understanding the project, integrate the new functionality into the existing architecture.

==================================================

2. PRODUCT STRUCTURE

==================================================

Keep EcoVitals as the main product name.

The main navigation should focus on:

1. Home

2. Insights

3. Vitals

4. Timeline

5. AI Assistant

6. Smart Aid

Keep useful existing features such as hydration, sleep, activity, BMI, etc., where appropriate.

Do not overload the UI with dozens of cards.

The Home page should immediately answer:

"How am I doing compared with my normal pattern?"

==================================================

3. PERSONAL BASELINE ENGINE

==================================================

Create a baseline system using historical user data.

The system should learn a user's normal range/pattern for measurements such as:

- Sleep duration

- Daily activity/steps

- Hydration

- Resting heart rate

- Other existing EcoVitals measurements

Do NOT rely only on generic population thresholds.

The main comparison should be:

USER'S RECENT DATA

versus

USER'S PERSONAL HISTORICAL BASELINE

For example:

Sleep:

Baseline: 7.4 hours

Recent: 5.1 hours

Deviation: -31%

Activity:

Baseline: 7,800 steps

Recent: 4,200 steps

Deviation: -46%

Resting heart rate:

Baseline: 72 BPM

Recent: 79 BPM

Deviation: +9.7%

Use reasonable demo/sample data if real data is unavailable.

Make the baseline calculations deterministic and transparent.

==================================================

4. PATTERN DETECTION ENGINE

==================================================

Create a structured pattern-analysis layer.

It should examine multiple signals together rather than treating every measurement independently.

Example:

Sleep ↓↓↓

Activity ↓↓

Hydration ↓

Resting HR ↑

→ UNUSUAL PATTERN DETECTED

The system should distinguish between:

- Normal variation

- Mild change

- Significant change

- Persistent change

Avoid alarming users unnecessarily.

Do not claim that a detected pattern proves a medical condition.

==================================================

5. MAIN HOME EXPERIENCE

==================================================

The Home page should have a prominent status section.

Examples:

NORMAL:

"Your recent pattern looks consistent with your usual baseline."

CHANGE:

"Something has changed from your normal pattern."

IMPORTANT:

"Your recent measurements show a persistent change from your usual baseline."

Use clear visual hierarchy.

The user should understand their status within a few seconds.

==================================================

6. "WHY?" FEATURE

==================================================

When an unusual pattern is detected, provide a prominent:

"Why?"

button.

Clicking it should show:

WHAT CHANGED

- Sleep decreased by X%

- Activity decreased by X%

- Hydration decreased by X%

- Resting heart rate changed by X%

WHAT CONTRIBUTED MOST

Explain which signals contributed most to the detected pattern.

WHAT WE DON'T KNOW

Clearly state that the measurements alone cannot determine the cause.

This transparency is extremely important.

==================================================

7. ACTION ENGINE

==================================================

After identifying a significant change, provide a safe action-oriented section.

Structure:

NOW

What the user can reasonably do right now.

TODAY

What they can pay attention to during the day.

MONITOR

What measurements/patterns they should continue watching.

WHEN TO SEEK HELP

If appropriate, clearly state when the user should consider contacting a healthcare professional or trusted adult.

Do not provide diagnosis.

Do not claim certainty.

Do not prescribe medication or treatment.

Use cautious language such as:

"This pattern can have many possible explanations."

"This does not indicate a diagnosis."

"Consider speaking with a healthcare professional if this persists or concerns you."

==================================================

8. TIMELINE

==================================================

Create a timeline showing how the user's measurements and detected patterns change over time.

Example:

MON

Normal

TUE

Normal

WED

Sleep decreased

THU

Activity decreased

FRI

Unusual pattern detected

SAT

Pattern returning toward baseline

The timeline should make the concept of "change from personal baseline" visually obvious.

==================================================

9. INSIGHTS PAGE

==================================================

Create a dedicated Insights page.

Show:

- Current baseline

- Recent deviations

- Detected patterns

- Pattern duration

- Confidence/strength of signal

- What changed

- Suggested next step

Avoid pretending that confidence means medical certainty.

Use terms such as:

"Pattern strength"

or

"Signal strength"

rather than implying diagnostic confidence.

==================================================

10. AI ASSISTANT

==================================================

Keep the existing AI assistant if it works.

Upgrade its purpose.

It should be able to answer questions about the user's EcoVitals data.

Examples:

"Why did my status change?"

"What changed this week?"

"How is my sleep compared with my normal?"

"What should I keep an eye on?"

The AI should receive structured EcoVitals data and baseline information rather than hallucinating measurements.

It must never invent user data.

If data is unavailable, explicitly say so.

The AI is an interpretation and education layer, NOT a medical diagnosis system.

==================================================

11. PHYSICAL SENSOR PREPARATION

==================================================

Do not force hardware into the application yet.

However, architect the data layer so environmental sensor data can be added later.

Potential future inputs:

- Temperature

- Humidity

- Environmental conditions

- Other appropriate sensor readings

The architecture should allow:

Sensor

→ Data input

→ EcoVitals data layer

→ Pattern engine

→ AI interpretation

Do NOT add fake hardware UI everywhere.

Only create clean abstractions/interfaces for future sensor integration if useful.

==================================================

12. DEMO MODE

==================================================

Create a DEMO MODE for competition presentation.

This is extremely important.

The app should be able to load a realistic simulated user history.

Demo scenario:

START:

User has a normal baseline.

Then the simulated recent data changes:

- Sleep decreases

- Activity decreases

- Hydration decreases

- Resting heart rate changes

EcoVitals detects:

"Unusual pattern detected"

The judge can then click:

WHY?

and see exactly what changed.

Then:

WHAT SHOULD I DO?

and see the safe action-oriented response.

Then simulate later data showing:

"Pattern returning toward baseline."

The entire flow should feel realistic and polished.

Make Demo Mode easy to reset.

Clearly label simulated data as DEMO/SIMULATED where necessary.

==================================================

13. DESIGN

==================================================

Keep the existing EcoVitals visual identity where it is good.

Upgrade the UI to competition-level quality.

Priorities:

- Clean

- Modern

- Professional

- Trustworthy

- Excellent typography

- Strong spacing

- Clear hierarchy

- Smooth transitions

- Responsive design

- Desktop and mobile support

- Accessible contrast

- No unnecessary visual clutter

Avoid generic AI-dashboard aesthetics.

The app should feel like a real product, not a hackathon template.

==================================================

14. TECHNICAL QUALITY

==================================================

Keep the project maintainable.

Do not create giant components unnecessarily.

Use reusable components.

Keep business logic separate from UI where practical.

Create clear modules for:

- Baseline calculations

- Pattern detection

- Demo data

- AI context

- Health data

- Insights

Do not hardcode everything directly into page components.

Do not break existing routes unnecessarily.

Do not remove working functionality simply to simplify the project.

==================================================

15. VERY IMPORTANT PRODUCT PRINCIPLE

==================================================

The core innovation must remain obvious:

EcoVitals does NOT simply tell users their numbers.

It learns:

"WHAT IS NORMAL FOR THIS PERSON?"

Then detects:

"WHAT HAS CHANGED?"

Then explains:

"WHAT CHANGED AND WHY DOES IT MATTER?"

Then helps the user:

"WHAT CAN I DO NEXT?"

The core loop is:

PERSONAL BASELINE

→ CHANGE DETECTION

→ EXPLANATION

→ ACTION

→ RECHECK

This should be visually and technically obvious throughout the application.

==================================================

16. BEFORE FINISHING

==================================================

Test the entire application.

Check:

- Existing pages still work.

- Navigation works.

- Demo Mode works.

- Baseline calculations work.

- Pattern detection works.

- Insights work.

- AI receives correct structured data.

- No fake measurements are presented as real.

- No medical diagnosis claims are made.

- Mobile layout works.

- Desktop layout works.

- No broken buttons.

- No console errors.

- No unnecessary duplicate components.

- Existing useful EcoVitals functionality remains intact.

Most importantly:

DO NOT just make the UI look different.

Implement the actual baseline → pattern detection → explanation → action architecture.

The final result should feel like a significant evolution of EcoVitals, not a completely unrelated replacement.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://eco-vitals-hub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ba04c24d-ce39-424e-840e-9f22da0682dd).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
