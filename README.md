# Doza

> **Say it. Doza it.**

Doza is a voice-first productivity mobile app that turns natural speech into organized actions such as tasks, reminders, events, shopping items, and notes.

Instead of typing everything manually, users can simply say what they need to do and let Doza organize it for them.

## ✨ Features

* 🎙️ Voice-first task input
* 🤖 AI-powered speech understanding
* ✅ Task management
* ⏰ Reminders
* 🛒 Shopping lists
* 📅 Events
* 📝 Notes
* 🔐 User authentication
* ☁️ Cloud data storage with Supabase
* 📱 Built for mobile with React Native and Expo

## 💡 How It Works

Users can say something naturally, for example:

> "Tomorrow at 3 PM remind me to call Mom, and I need to buy coffee and toothpaste."

Doza can turn that into:

```text
Reminder
└── Call Mom
    └── Tomorrow, 3:00 PM

Shopping
├── Coffee
└── Toothpaste
```

The user can review the results before saving them.

## 🛠️ Tech Stack

### Mobile App

* React Native
* Expo
* TypeScript

### Backend & Database

* Supabase
* PostgreSQL
* Supabase Auth
* Supabase Storage
* Supabase Edge Functions

### AI & Voice

* Speech-to-text
* AI language processing

## 🏗️ Architecture

```text
┌─────────────────────────┐
│     React Native App    │
│        + Expo           │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│      Voice Input        │
│    Speech-to-Text       │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│   Supabase Edge         │
│       Function          │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│       AI Processing     │
│   Natural Language →    │
│    Structured Actions   │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│   Confirmation Screen   │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│  Supabase PostgreSQL    │
│                         │
│  Tasks                  │
│  Reminders              │
│  Events                 │
│  Shopping Lists         │
│  Notes                  │
└─────────────────────────┘
```

## 📂 Project Structure

```text
doza/
├── app/
│   ├── (auth)/
│   ├── (tabs)/
│   └── ...
├── components/
├── lib/
│   └── supabase.ts
├── assets/
├── .env
├── .gitignore
├── app.json
├── package.json
└── README.md
```

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/722stiffen/doza.git
cd doza
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_key
```

> Never commit your `.env` file or expose Supabase service-role/private keys in the mobile application.

### 4. Start the development server

```bash
npx expo start
```

You can then run the application using:

* Android emulator
* iOS simulator
* Expo Go
* Development build

## 🔒 Security

Doza uses Supabase Row Level Security (RLS) to protect user data.

Each authenticated user should only be able to access their own:

* Tasks
* Reminders
* Events
* Shopping lists
* Notes
* Voice inputs

AI API keys and other private secrets should be handled server-side through Supabase Edge Functions rather than stored inside the React Native application.

## 🗺️ Roadmap

### MVP

* [ ] User authentication
* [ ] Profile setup
* [ ] Voice input
* [ ] Speech-to-text
* [ ] AI action parsing
* [ ] Task management
* [ ] Reminders
* [ ] Shopping lists
* [ ] Confirmation before saving
* [ ] Supabase database integration

### Future

* [ ] Events and calendar integration
* [ ] Notes
* [ ] Push notifications
* [ ] Search
* [ ] Recurring reminders
* [ ] Taglish/Filipino voice support
* [ ] Screenshot → actions
* [ ] Photo → actions
* [ ] PDF → actions
* [ ] Location-based reminders
* [ ] Smart daily planning

## 🎯 Goal

Doza is built around a simple idea:

**Typing is sometimes the hardest part of getting something done.**

Instead of opening an app, finding the right screen, and typing everything manually, Doza lets users simply say what they need.

**Say it. Doza it.**

## 📄 License

This project is currently for personal and educational development.
