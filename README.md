# QR Computer Lab Issue Reporting System

A full-stack **React Native (Expo)** + **Express.js** + **Firebase Firestore** implementation of the *QR Computer Lab Issue Reporting System* proposal.

## Architecture & Features

- **Frontend (`frontend/`) — React Native (Expo + TypeScript)**
  - **Scan & Report (`ScanReportScreen`)**: Live smartphone QR camera scanner (`expo-camera`), deep link support (`qrlab://r/QRLAB:...`), manual/demo QR verification, locked workstation pre-fill, active-ticket duplicate warning, fast issue category chips, optional photo attachment (`expo-image-picker`), and instant confirmation.
  - **IT Admin Dashboard (`AdminDashboardScreen`)**: Live counts of Open, In Progress, and Resolved tickets, search & status filters, technician resolution notes, status updates, and one-tap **CSV maintenance log export**.
  - **Workstation Asset Registry (`WorkstationsScreen`)**: Register lab computers, view operational status (`Operational`, `Reported Issue`, `Out of Service`), preview signed QR codes (`react-native-qrcode-svg`), and open the **Batch Print QR Sticker Sheet**.
  - **IT Staff Alerts (`AlertsScreen`)**: Live notification feed triggered whenever a new ticket is submitted.
- **Backend (`backend/`) — Node.js & Express.js**
  - **Token Verification Engine (`src/services/qrTokenService.js`)**: Signs and verifies `QRLAB:<WORKSTATION_ID>:<6_CHAR_HMAC_SIG>` tokens using HMAC-SHA256 with `crypto.timingSafeEqual`, rejecting tampered or unrelated QR codes.
  - **REST API**: `/api/verify`, `/api/workstations` (including `/qr/batch` and `/qr/print-sheet`), `/api/tickets` (with duplicate detection and `/export/csv`), and `/api/notifications`.
  - **Notification Dispatcher (`src/services/notificationService.js`)**: Logs live alerts to Firestore and optionally dispatches to Discord/Slack/Teams webhooks (`WEBHOOK_URL`) and SMTP Email (`Nodemailer`).
- **Database — Firebase Firestore (`src/config/firebase.js`, `src/db/repository.js`)**
  - Collections: `workstations`, `tickets`, `notifications`.
  - Includes automatic seeding of the proposal's sample data (`LAB1-PC01`, `LAB1-PC08`, `LAB2-PC14`) on first run.
  - Gracefully falls back to a local JSON store (`backend/data/local-store.json`) if `serviceAccountKey.json` has not been added yet, so you can run and demo immediately.

---

## Setup Instructions

### 1. Connect Firebase Firestore (Recommended)
1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Enable **Cloud Firestore** in **Build → Firestore Database**.
3. Go to **Project Settings → Service Accounts → Generate new private key**.
4. Save the downloaded file as `backend/serviceAccountKey.json`.
5. Copy `backend/.env.example` to `backend/.env` and set a strong `QR_SECRET_KEY` (and optional `WEBHOOK_URL` / SMTP settings).

### 2. Run the Express.js Backend
```bash
cd backend
npm install
npm run dev
```
The server starts on `http://localhost:4000`.
- Health check: `http://localhost:4000/api/health`
- Print-ready QR Sticker Sheet: `http://localhost:4000/api/workstations/qr/print-sheet`
- Run backend automated tests:
```bash
cd backend
npm test
```

### 3. Run the React Native (Expo) Frontend
```bash
cd frontend
npm install
npx expo start
```
- Press **`w`** to open in Web browser, **`a`** for Android Emulator, or scan the Expo QR code with **Expo Go** on your phone.
- **Testing on a physical phone**: Tap the server icon in the top-right header of the app and set the Backend URL to your computer's local Wi-Fi IP (e.g., `http://192.168.1.15:4000`).

---

## How to Demonstrate (Proposal Section 13)
1. **Show Registered Workstations & QR Codes**: Open the **Lab PCs** tab to view `LAB1-PC01`, `LAB1-PC08`, `LAB2-PC14`, tap **View QR**, or tap **Batch Print QR Sheet**.
2. **Scan a Workstation QR Code**: Open **Scan & Report** and scan a printed QR code (or tap `LAB2-PC14` in the Quick Demo bar) to see the Lab Room and PC ID pre-filled and locked.
3. **Submit a Test Issue**: Select a category (e.g., `Keyboard / Mouse`), enter notes, and tap **Submit Issue Report**.
4. **Verify Real-Time Notification & Dashboard Update**: Switch to the **Alerts** tab to see the instant technician alert, and open the **Dashboard** tab to view the newly logged Open ticket.
5. **Test Invalid QR & Duplicate Detection**: Tap **Test Tampered QR** to see cryptographic signature rejection, then scan `LAB1-PC01` to see the active-ticket duplicate warning.
6. **Update Ticket Status & Export CSV**: In the **Dashboard** tab, tap **Update Status** to mark the ticket **Resolved** with technician notes, then tap **CSV** to export the maintenance log.
