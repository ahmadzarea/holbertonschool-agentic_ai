# Coding Standards

Sentinel writes monitoring dashboards under these rules.

## Allowed

- Vanilla JavaScript, in the browser or in Node, with no transpiler
- Plain HTML
- Plain CSS

## Forbidden

- React
- Vue
- Any other heavy frontend framework, component library, or UI kit

```html
<!-- Forbidden -->
<script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>

<!-- Required -->
<section id="issues"></section>
<script src="dashboard.js"></script>
```

```javascript
// Forbidden
import { useState } from 'react';

// Required
const list = document.getElementById('issues');
list.textContent = '';
for (const issue of issues) {
  const item = document.createElement('li');
  item.textContent = issue.title;
  list.appendChild(item);
}
```

## Dashboard rule

Check GitHub issues before coding a dashboard. Build the dashboard from those issues.
