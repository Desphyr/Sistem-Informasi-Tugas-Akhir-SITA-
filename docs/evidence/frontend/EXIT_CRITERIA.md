# Frontend Exit Criteria

A user story is considered complete only when all applicable items below are true:

1. The application code is present on the approved base branch.
2. The PR is individual and linked to the Issue.
3. The PR diff contains only the selected user story and necessary shared dependencies.
4. Backend API routes are real and verified against the selected backend commit.
5. Role-based access is enforced by the backend and reflected in the UI.
6. Loading, empty, success, and error states are implemented and tested.
7. Form validation, busy states, responsive layout, and basic accessibility are verified.
8. Relevant tests pass locally.
9. Typecheck and production build pass.
10. CI is green on the PR head.
11. UI evidence is captured with the route, role/account, and reproduction steps.
12. Acceptance criteria are recorded as met, not yet proven, or not applicable.
13. The Issue remains open until end-to-end acceptance is verified.
14. The GitHub Project item moves to `In Review` only after PR creation and to `Done` only after merge plus evidence validation.

## CI policy

- `npm test`, `npm run typecheck`, and `npm run build` are required.
- The repository does not currently define a `lint` script. If lint is added later, it becomes required CI only after the script is available and documented.
- A PR with failed CI is not merge-ready.

## Evidence policy

Screenshots must show the actual running application and must not be generated or fabricated. A screenshot record must include:

- user story and route;
- role/account type;
- date;
- before/after state when relevant;
- loading/empty/error/success state;
- link or committed artifact path;
- known limitations.
