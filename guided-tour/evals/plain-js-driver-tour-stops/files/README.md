# Trailhead

Membership pages for a fictional hiking club. Plain HTML, CSS and JavaScript: no build step, no framework,
no tests. Demo data is in `app.js`; nothing is saved.

## Run

Serve the folder with any static server, for example:

    npx serve .            # or: python -m http.server 8080

## Pages

| Page | File | What it is for |
|---|---|---|
| Members | `index.html` | The member list: search, invite, renew, remove |
| Events | `events.html` | Upcoming walks: sign up, and (organisers) create or cancel |

Each page sets `<body data-page="...">`.

## Roles

- **member**: can search members and sign up for events.
- **organiser**: can also invite, renew and remove members, and create or cancel events.

There is no sign-in. The "View as" select in the header switches role and is remembered in `localStorage`
(`trailhead.role`). `?as=organiser` in the URL sets it too.

## Language

English only for now. All text is in the HTML.

## Styling

Colours and spacing are CSS variables at the top of `styles.css`.
