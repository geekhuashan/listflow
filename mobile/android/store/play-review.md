# Google Play review answers

Answers for the Play Console sections a reviewer reads, next to `data-safety.md`, so a change to the app's behaviour changes them in the same pull request (OpenSpec change `play-production`, design D6). `./gradlew :app:checkStoreMetadata` fails without this file.

## App access

Listflow connects to the server each user chooses. A GitHub APK release needs no Play review account.

For a Play submission, use a separate HTTPS server on the release under review. Create a reviewer account, add four completed tasks for today and a few open tasks, and share a sample project called “Household” from another test account. Confirm a fresh install can sign in. Keep personal servers and data out of review.

The upstream OpenTodo review server is `review.open-todo.app`. It belongs to the upstream release. For Listflow, replace both examples below with your own review host and account before copying the instructions to **App content → App access → All or some functionality is restricted → Add instructions**. Enter the password only in Play Console.

> 1. On the first screen, enter `review.example.org` and tap Connect.
> 2. Sign in as `appreview@example.org` using the password supplied in Play Console.
> 3. Open Inbox and check a task. The fifth completion of the day shows a brief celebration with Undo.
> 4. Long-press the home screen, open Widgets → Listflow and add a list widget. Check a task there and tap the logo to open the app.
> 5. Open a task, set a reminder a few minutes ahead and allow notifications and alarms when asked. Open “Household” to see sharing and assignments.

## Exact alarms

The app declares `SCHEDULE_EXACT_ALARM`, which the user grants in the system settings, and not `USE_EXACT_ALARM`, which Play reserves for alarm clock and calendar apps. If the Console asks for the exact-alarm declaration:

> Users set reminders on their own tasks at a time they choose ("remind me at 9:00"). The app schedules the next seven days of these reminders as exact alarms so they fire on time without a push service. The user grants the permission from the app's notification settings; without it the app falls back to inexact alarms and reminders may arrive a few minutes late. No alarm is set that the user did not ask for.

## Full-screen intent

The app declares `USE_FULL_SCREEN_INTENT` for urgent reminders (OpenSpec change `android-urgent-alarms`): a reminder the user marked **Urgent** rings as a full-screen alarm over the lock screen. Since 2025-01-22 Play leaves the permission on by default on Android 14+ only for apps whose core functionality is an alarm clock or calls. Listflow is a task manager, so in **App content → Full-screen intent** answer that full-screen intents are **not** its core functionality. The app then asks the user for the permission (Android's full-screen notifications page) when they turn Urgent on, and without it shows the alarm as a heads-up notification that still rings. If the Console asks how the app uses it:

> Users can mark a reminder they must not miss as Urgent ("take the medicine at 8:00"). At its time the app rings it like an alarm clock: a full-screen screen over the lock screen with Done, Snooze 10 min and Dismiss, and the alarm sound until the user answers. It is used only for reminders the user marked urgent, never for anything else. The user allows it from the app when turning Urgent on; without it the reminder is a heads-up notification.

## Content rating (IARC questionnaire)

- **Category:** Utility, Productivity, Communication, or Other ("All other app types").
- **Violence, sexuality, language, controlled substances, gambling:** No.
- **Does the app let users interact or exchange content?** Yes: users can share tasks and projects with people they invite on their own server. There is no public content, chat with strangers or location sharing with other users.
- **Does the app share the user's current location with other users?** No.
- **Does the app allow users to purchase digital goods?** No.
- **Is the app a web browser or search engine?** No (it opens only the server the user entered; other sites open in the browser).

Expected rating: Everyone / PEGI 3 (with "Users interact").

## Ads, target audience and news

- **Contains ads:** No.
- **Target age group:** 18 and over (a work and personal task manager; not designed for children).
- **News app:** No.
- **Government app:** No.
- **Financial features, health features:** None.

## Foreground services and other declarations

- **Foreground service:** none.
- **Background location:** used only for optional location reminders ("Location reminders on this phone" in Settings → Notifications, off by default). The app shows a disclosure that the position stays on the phone before Android's permission prompt, watches the reminders' places with Android's proximity alerts, and never sends the position anywhere. The Console's background-location declaration is prepared with the `location-reminders` change.
- **Does the app share the user's location?** No: it is used on the device only and is not collected (see `data-safety.md`).
- **Photos and videos, all files access, accessibility, VPN:** not used.
- **Account deletion:** the app creates no account with the developer. Accounts live on the server the user entered and are deleted there by whoever runs it (**Settings → Server → People → Users**). If the Console asks for a deletion URL anyway: `https://github.com/geekhuashan/listflow/blob/main/docs/settings-server.md#people`.
