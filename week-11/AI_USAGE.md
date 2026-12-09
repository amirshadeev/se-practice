# AI Usage Disclosure — Week 11

Required by the course academic policy (Generative AI use level **D — AI-integrated**).
You are responsible for the accuracy, testing and integrity of everything you submit,
including anything an AI tool produced.

| Tool | Exact model / plan | Used for | Which files it touched |
| --- | --- | --- | --- |
| Gemini | Model not displayed; chat| Generated the mock explanation feature and its tests| app/src/explain.ts, app/src/explain.test.ts, app/src/App.tsx|
| ChatGPT| GPT-6 |Explained errors, reviewed implementation, and helped identify potential issues | No direct local file edits|
| No direct local file edits
ChatGPT | GPT-6 | Helped prepare and revise the lab report and submission documentation | No direct local file edits; I copied the suggested text |
| Gemini / ChatGPT | Models listed above| Iterative review and corrections during implementation | Changes were applied to the project files by me |

**Every file the assistant changed in Task 3 was reviewed by me before I accepted it (§4.2):** yes
<!-- Name anything you accepted without reading. -->

**No API key, token or provider call is anywhere in `app/src/`:** yes

**The review in Task 6 ran in a mode where the assistant could not edit, and `git status` showed no
change afterwards:** no — an autonomous Task 6 review was not run. The code review was manual and read-only.
<!-- If it edited anything, say what and how you undid it. -->

**I labelled every finding in §7.3 after verifying it myself:** yes

**I used another assistant as well (to explain an error, to draft text in lab-report.md, …):**  yes — Gemini was used for code generation; ChatGPT was used for explanations, manual review, and report preparation.
<!-- If "yes": which one, the exact model, and for which section. -->

**Every terminal output in lab-report.md was pasted from a real run, unedited:** yes

**I can explain how explainAvailability handles a timeout and a contradicting answer, without the
assistant:** yes

**Anything I accepted from the AI without fully understanding it:** none
<!-- Name the file and the part. An honest entry here costs far less than a blank one that turns out to be untrue. -->

Signed: Amir Shadeyev
Date: 10.12.2026
