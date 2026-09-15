# AGENTS.md

## Projects:
  - `/api`: ignored

## Operation:
  - Work with currently checked out files. Never destructively check-out a file to overwrite working tree, unless explicitly asked, or explicitly confirmed.
  - Do not manipulate git: do not commit, do not push, do not pull, do not fetch, do not rebase; unless explicitly asked to do so, or explicitly confirmed.
  - If the nature of your operation requires manipulating git, you must explicitly explain it, ask me, and I must explicitly confirm it.

## Coding style
- "Default" style for the relevant file type.
- If a configuration file, such as .editorconfig (and others) is present, the styles must be respected for new code.
- Refinement of the rules:
  - If statement:
      - Without else: when 1 line: no `{}`, always break line between condition and statement.
        ```
        if (condition)
          action;
        ```
        Exception to this rule: When action is 1 statement, but still wraps to multiple lines (such as when line was too long), braces will be used.
      - With else: even 1 line: `{}` must be used.
        ```
        if (condition)
        {
          action;
        }
        else
        {
          action;
        }
        ```
      - The actual bracing style is defined by the rules above.
  - Fields:
    - modern ECMAScript is used: #myPrivate and myPublic field.
    - typescript-style fields with modifiers are used only when needed, such as protected fields.
    - class fields should be marked with the `readonly` keyword when it makes sense.
  - A statement or expression never follows the line after a closing `}`:
  ```
  if (...) {
    {
      {
        ...
      }
                // <-- empty line
      ...
    }
  } // <-- follows immediately
  ```
