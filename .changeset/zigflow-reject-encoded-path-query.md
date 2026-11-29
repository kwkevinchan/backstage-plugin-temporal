---
'@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow': patch
---

Reject a serverless-workflow definition target when its fully decoded path contains `?` or `#`. Some SCM fetch helpers splice the decoded filepath into the API URL without encoding it, so an encoded query or fragment in the path could read a non-YAML file or select another ref. Azure DevOps URLs that name the file in the `path` query parameter are still accepted.
