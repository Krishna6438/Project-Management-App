# FlowBoard

A modern, responsive Trello-like collaborative project management tool built with pure HTML, CSS, and Vanilla JavaScript.

FlowBoard includes localStorage-based authentication, board management, drag-and-drop kanban workflows, dashboard insights, and premium dark UI styling.

## Highlights

- Local auth system with Register and Login
- Session persistence using localStorage
- Multi-board management (create, select, delete)
- Kanban task flow with drag and drop
- Task CRUD with details modal (title, description, due date)
- Search and status filtering
- Dashboard summary cards and insight panels
- Toast notifications and loading overlays
- Auto-save behavior for boards and tasks
- Demo seed data for immediate preview

## Tech Stack

- HTML5
- CSS3 (custom, responsive, glassmorphism-inspired UI)
- Vanilla JavaScript (no frameworks)
- Browser localStorage for data persistence

## Project Structure

- index.html: Landing page with login/register UI
- dashboard.html: Main application dashboard and kanban workspace
- style.css: Complete styling, layout, animations, responsive rules
- app.js: Authentication, board/task logic, rendering, persistence

## Getting Started

1. Open the project folder in VS Code.
2. Run the app with any static server, for example:
   - VS Code Live Server extension, or
   - Python simple server from the project directory:

```bash
python3 -m http.server 8080
```

3. Open:

```text
http://localhost:8080
```

## Demo Account

Use the seeded demo account on first run:

- Email: demo@flowboard.dev
- Password: demo123

## Authentication Flow

- Register stores user credentials in localStorage.
- Login validates credentials against stored users.
- Session is tracked through a localStorage session object.
- Logout clears the active session and redirects to landing page.

## Data Persistence Model

FlowBoard uses localStorage keys such as:

- pm_users: Registered users
- pm_session: Active session details
- pm_boards_<email>: Boards and tasks scoped by user email
- pm_current_board_<email>: Last selected board per user
- pm_seeded_v1: One-time seed marker

## Core Features

### Board Management

- Create new boards
- Delete boards (with confirmation)
- Switch active board from the sidebar

### Task Management

- Add, edit, and delete tasks
- Store title, description, due date, status, timestamps
- Move tasks across columns via HTML Drag and Drop API

### Dashboard Insights

- Total boards, total tasks, completed tasks, progress percentage
- Recent activity list
- Upcoming deadlines list
- Workflow health message based on board distribution

## UI and UX Notes

- Dark mode first visual system
- Gradient accents and glass-style cards
- Smooth transitions and lightweight animations
- Responsive layout for desktop and mobile
- Empty states and loading indicators

## Limitations

- Data is stored only in browser localStorage (no backend)
- Passwords are stored in plain text (for demo/local use only)
- Multi-user collaboration is simulated locally, not real-time network sync

## Future Improvements

- Secure password hashing and backend auth
- Real multi-user sync with WebSocket/Firebase/Supabase
- Labels, priorities, assignees, and attachments
- Activity audit timeline per board
- Export/import board data

## License

This project is intended for learning, demo, and portfolio usage.
