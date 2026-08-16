# IT Inventory Control System - 2.1vTest

> Made by: Douglas Augusto da Silva.

This project aims to improve the current spreadsheet-based process for IT inventory control, targeting better organization and productivity gains by replacing the current spreadsheet-based inventory system.

[![.NET](https://img.shields.io/badge/.NET-10-purple)](https://dotnet.microsoft.com/pt-br/)
[![HTML](https://img.shields.io/badge/HTML-5-orange)](https://developer.mozilla.org/pt-BR/docs/Web/HTML)
[![JavaScript](https://img.shields.io/badge/JavaScript-26.5.0-yellow)](https://developer.mozilla.org/pt-BR/docs/Web/JavaScript)
[![React](https://img.shields.io/badge/React-19-lightblue)](https://react.dev/)
[![CSS](https://img.shields.io/badge/CSS-blue)](https://developer.mozilla.org/pt-BR/docs/Web/CSS)
[![Docker](https://img.shields.io/badge/Docker-darkblue)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

### Registering new items

The following information is available and can be edited when registering new items in the system.

- Upload an item photo (`.png` or `.jpg`, up to 10MB).
- Select the type of item being registered, among, phone, monitors, laptops and etc.
- Model and brand of the item (e.g., Dell Extreme Laptop).
- Additional information (e.g., model with a cracked screen).
- Availability status of the item, one of:
    - Available
    - Loaned (enables the due date, which technician, and who it was loaned to)
    - Unavailable
- Condition of the item, one of:
    - New
    - Used
    - Under Maintenance
    - Broken

### Editing already-registered items
Allows editing all the parameters described above for items already registered in the inventory system, such as updating the asset number or correcting incorrectly entered information.

> Only admin accounts can register brand-new items. Regular users land on the Register page with
> an existing item already open (chosen at random) and can only update it — inventory
> "movements" — never create a new registration. The submit button reads "Update item" for them.

### Searching items in the inventory

The system includes a search mechanism, allowing items to be found by asset number, item name, or a keyword within the item record, and also filtered by the criteria described in section *2.1*, making it easier to find items across the site. Each browser tab keeps its own independent session, so signing in as a different user in another tab no longer logs the first one out.

### Item history
Every item keeps a chronological log of its status/condition changes and any free-text notes added when it's edited, together with who made the change and when — visible on the Register page while editing an existing item.

### Low-stock alerts
Each item type can have a minimum-quantity threshold (set by an admin on the Dashboard). When the number of available items of a type drops below it, an alert banner shows up on the Dashboard.

### User management
An administrator account named `admin.besttechti` is created, with its password managed outside the system (never in plain text in the code — see `docs/architecture/doc_backend.md` and `docs/architecture/doc_security.md`). Every logged-in user, including this one, can rotate their own password from the "Change password" option in the user menu. Admins can:
- Create new users, via a "Create new User" button that reveals the form on demand.
- Permanently delete a user — a two-step confirmation: a warning pop-up, then a dedicated page
  asking for the *acting admin's own* password before the delete goes through. The item, loan,
  and purchase records they touched keep a text snapshot of their name taken at the time, so
  those stay attributable even after the account is gone — only their login is removed.
- Edit existing users' information, such as usernames, passwords, and administrator status —
  including, now, changing `admin.besttechti`'s own password from this screen, as long as at
  least one other admin exists. The edit form, like the create form, only shows up when you
  click a user's "Edit".

An extra tab is enabled to perform these tasks, accessible only to admin accounts.

> For security reasons, the `admin.besttechti` account's username can never be changed and it can
> never be deleted, nor can another account with the same name be created. Its password can only
> be changed here when a second admin exists, as a safety net. The system also never allows
> deleting or demoting the last remaining administrator. Every password set or changed must be at
> least 12 characters long, with an uppercase letter, a lowercase letter, and a number. Login
> attempts are also rate-limited per minute to make brute-force attacks harder.

## System sections
For better organization, the system's features are split across different tabs, as follows.

### Login screen
Where the system user signs in with a username and password.

### Dashboard
The home screen. Three pie charts (by type, by status, by condition — each with its own
color-coded legend showing quantities) give an at-a-glance overview of the whole inventory.
Below them, two bar charts split equipment strictly by availability: what's in stock (top) versus
what's loaned out or unavailable (bottom), by type — so it's immediately clear what needs
restocking versus what's sitting idle. Both bar charts are filterable by **item condition**. A
low-stock alert banner shows up here too, when any item type drops below its configured minimum.

### Register
Allows registering and editing items in the inventory, including their history and notes, and
registering how many identical items to add at once (e.g. a batch of the same mouse) via the
Quantity field. Admins also get a Purchases section further down the page, for recording
equipment purchases (invoice number, supplier, date, product list, and an optional invoice file
upload) with a searchable purchase history. Regular users don't see this tab in the top menu —
they land here only by clicking an item on the Equipment page, and can just update that item.

### Equipment
Lists every registered item, with 3 filters (type, condition, status), sortable columns (Item,
Status, Condition, Date, Registered by), and 3 aggregation modes (by type, by condition, by
status) that summarize the filtered items into counts per group — like a pivot table, with each
group expandable to see the individual items inside it. Items load 10 at a time, with a "Load
more items" button to fetch further pages. Loan details (technician, borrowed by, due date) show
up inline for loaned items, and clicking any item's photo or name jumps straight to it on the
Register page.

### Item Aspects
Lets admins create, rename, and delete item types (blocked if the type still has registered items
or purchases), and edit each type's low-stock alert threshold in the same table.

> Available only to admin accounts.

### User Management
Allows creating new users, deleting them (with password confirmation — deleted users' names stay
attached to what they registered/moved), and editing existing users' information (including
administrator status). The user list stays uncluttered: the create/edit form only shows up when
you click "Create new User" or a row's "Edit".

> Available only to admin accounts.

## Frameworks and technologies used
Development uses a Windows environment with WSL, along with ASDF to install and manage the programming language toolchains. The system was built with the following technologies:

### Frontend
- HTML
- CSS
- JavaScript - 26.5.0v
- React - 19v

### Backend
- C# and .NET project structure - 10.0v
- SQL Server
- End-to-end HTTPS (real certificate in production; local development certificate during development)
- Docker — `docker-compose.yml`/`Dockerfile.api` ready for the database and API packaging; the development environment currently runs SQL Server natively on Windows rather than the container (details in `docs/architecture/doc_docker.md`)

## Running the project
For a complete step-by-step guide on how to execute the project, see `docs\execution_manual.md`.
the base users I created for testing are:
- User: `john.doe` | Password: `TestPassword1234!`
- User: `admin.besttechti` | Password: `StrongAdminPassword123!`

> Make sure all languages and frameworks are installed in their respective versions.

### Windows environment
```shell
## Running the backend:
wsl
cd ~/your_folder/ItInventoryControl\backend\Inventory.Api && dotnet run

## Running the frontend
wsl
cd ~/your_folder/ItInventoryControl\frontend && npm run dev
```
### Linux environment
```bash
## Running the backend:
cd ~/your_folder/ItInventoryControl\backend\Inventory.Api && dotnet run

## Running the frontend
cd ~/your_folder/ItInventoryControl\frontend && npm run dev
```

## Final notes
- For more information on each part of the project, see `docs/architecture/` — it includes `doc_backend.md`, `doc_database.md`, `doc_docker.md`, `doc_frontend.md`, `doc_security.md`, and `project_structure.md`.
- This project is an adapted, generalized version of a real e-commerce application, built for portfolio purposes. Data, branding, and specific integrations have been replaced with generic/fictional versions.
