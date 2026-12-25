image=mcr.microsoft.com/playwright:v1.66.1-noble

container |
  from $image |
  with-directory /src .|
  with-workdir /src |
  with-exec npm install --global bun@1.5.0 |
  with-exec bun install --frozen-lockfile |
  with-exec bun run test | stdout
