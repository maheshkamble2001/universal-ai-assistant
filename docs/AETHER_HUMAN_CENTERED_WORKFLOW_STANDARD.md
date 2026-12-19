# Aether Human-Centered Workflow Experience Standard

Status: Product-wide UX requirement.
Applies to: Every user-facing and admin-facing workflow, including AFIO.

## 1. Core principle

Aether can be technically advanced internally, but every user-facing workflow must feel simple, understandable, predictable and recoverable.

A user should be able to answer at any moment:
1. Where am I?
2. What am I trying to accomplish?
3. What has already happened?
4. What is happening now?
5. What do I need to do next?
6. What happens if I continue, cancel or go back?
7. Did it succeed, fail or partially complete?

Do not expose internal architecture, provider orchestration, resource resolution or technical jargon unless the user asks for advanced details.

## 2. Progressive disclosure

Present information in layers:

- **Simple view (default):** plain-language purpose, current status, next action and essential information.
- **Details view:** steps, decisions, inputs/outputs, dependencies and execution details.
- **Advanced view:** technical configuration, provider/model, APIs, logs, JSON/config, diagnostics and evidence.

Remember the selected detail level where appropriate. Never hide important warnings, costs, permissions or irreversible consequences behind an advanced toggle.

## 3. Every workflow needs a clear structure

Each flow should provide, where applicable:

- A clear name using the user's language.
- One-sentence explanation of what it does and why.
- A visible start point and expected outcome.
- Numbered or staged steps in the order they happen.
- Current step and overall status.
- What information or permission is needed from the user.
- What Aether will do automatically.
- What requires user/Admin approval.
- Expected duration or resource/cost information only when supported by real data.
- A clear next action.
- A safe way to go back, cancel, retry or recover.

Avoid showing all stages at once when that overwhelms the user. Use guided steps for complex tasks.

## 4. Plain-language status system

Use consistent labels and explanatory text. Examples:

- Not started — "अजून सुरू झालेले नाही"
- Ready — "सुरू करण्यासाठी तयार"
- In progress — "सध्या काम सुरू आहे"
- Waiting for you — "तुमच्या कृतीची गरज आहे"
- Waiting for Admin — "Admin कडून resource/configuration आवश्यक आहे"
- Completed — "काम पूर्ण झाले"
- Partially completed — "काही भाग पूर्ण झाले; काही बाकी आहेत"
- Needs attention — "पुढे जाण्यापूर्वी तपासणी आवश्यक आहे"
- Failed — "काम पूर्ण झाले नाही"; show the reason and recovery action.

Never use color alone. Pair state with a label and appropriate icon. Do not mark completion without evidence.

## 5. Guided flow patterns

Choose the pattern that fits the task:

- Simple action: one clear page with a primary button.
- Short form: grouped fields with inline explanations and validation.
- Multi-step task: stepper/wizard with progress, Back, Continue and safe exit.
- Complex process: visual timeline with completed/current/upcoming steps.
- AI-assisted work: explain plan → show required resources → confirm consequential choices → execute → review result.
- Long-running process: live event-based progress, current stage, elapsed time if available, and cancel/retry where supported.
- Admin configuration: simple defaults first; advanced configuration on demand.
- Troubleshooting: explain the issue in plain language, its impact and exact recommended next action.

Do not force every workflow into a wizard. Keep simple tasks simple.

## 6. AI transparency and user control

When Aether plans or acts, communicate:
- What it understood from the user's request.
- What it intends to do.
- Which resources or capabilities it will use when relevant.
- What is waiting for user/Admin input.
- What it has actually completed.
- What evidence supports the result.
- What remains incomplete or uncertain.

AI suggestions must be distinguishable from applied changes. Ask for confirmation for consequential actions. Do not silently replace a user-selected unavailable provider/model; follow the existing resource provisioning policy.

## 7. Language and terminology

- Use clear, natural language and consistent labels.
- Support Marathi and English without mixing terminology inconsistently.
- Explain technical terms in simple language on first use.
- Prefer action labels such as "Create task", "Review result", "Add resource" over vague labels such as "Process", "Manage" or "Execute".
- Use examples and contextual help for unfamiliar concepts.
- Keep error messages constructive and actionable; never expose secrets, stack traces or raw internal errors to ordinary users.

## 8. Navigation and orientation

- Keep current location visible through page title, breadcrumbs and active navigation.
- Provide contextual "What is this?" help for complex areas.
- Use consistent placement for primary actions, status and help.
- Preserve search, filters and selection when moving into and back from details where practical.
- Provide a useful empty state explaining how to get started, not merely "No data".

## 9. Accessibility and cognitive load

- Use readable typography, adequate contrast and consistent spacing.
- Keep one dominant primary action per screen when possible.
- Avoid dense walls of text, excessive cards, unexplained icons and too many simultaneous choices.
- Ensure keyboard operation, focus management and screen-reader labels.
- Respect reduced-motion settings.
- Provide responsive layouts without hiding critical actions on mobile.
- Use confirmations for destructive or irreversible actions, with clear consequences.

## 10. Required states for every interactive flow

Design and implement:
- Initial / empty
- Loading / in progress
- Success / completed
- Partial success
- Validation error
- API/service failure
- Permission denied
- Waiting for user or Admin
- Cancelled
- Retry / recovery
- Offline or unavailable dependency where relevant

Only show states that the real workflow can produce. Never fabricate live status or progress.

## 11. Usability validation

For each major workflow, test with a first-time user scenario:
- Can the user explain the purpose after reading the page heading and description?
- Can the user identify the next action without assistance?
- Can the user understand what will happen before confirming?
- Can the user recognize whether the task is complete?
- Can the user recover from a common error?
- Can the user use the flow on a small screen and with a keyboard?

Record usability issues and fix them before marking the workflow complete.

## 12. Definition of done

A flow is not UX-complete until its purpose, steps, current state, next action, consequences, errors and recovery are understandable to its intended user. Technical correctness and visual polish do not replace user comprehension.
