# a-git

`a-git` is a prototype for an accessible Git interface.

The command engine for `a-git` is frontend-neutral. The terminal CLI today and future graphical UI both consume the same command contracts and results.

## Requirements

Contributors must have installed:

- Node.js 20 or later (to use development tools) and
- Git (to run integration tests).

## Accessibility

The terminal output conveys meaning through text, headings, lists, and label/value pairs.

The terminal output does not rely on color alone.

## Available Commands

Currently, there are 12 available commands:

- status
- branch list
- branch create <branch-name>
- branch delete <branch-name>
- branch switch <branch-name>
- branch rename <current-branch-name> <new-branch-name>
- tag list
- tag create lightweight <tag-name>
- tag create annotated <tag-name> <tag-message>
- tag delete <tag-name>
- tag show <tag-name>
- stash list

To discover commands, simply run `a-git` without any arguments.

## Get Started

Warning: the program is still under development so some commands might not work as expected.

Clone the repository, navigate to the root directory, then execute the following:

```bash
npm install
npm run build
```

Inside the project directory, run `node dist/cli.js`.

To run `a-git` from any directory, you must first create a symbolic link by running `npm link`.

## Development

For testing, use `npm run test`.

For running the CLI, use `npm run start --`.
