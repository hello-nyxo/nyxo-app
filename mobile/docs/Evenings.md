# Evening planning on iPhone

The countdown on Tonight leads to wind-down, then to bedtime. Tap **Change** to edit the schedule. Wake time is held constant and the app never changes an alarm.

## How the numbers work

- One local evening runs from noon until the next noon. The screen advances to the next evening 90 minutes past the current bedtime. Free minutes exclude wind-down.
- The review always measures against the goal saved at check-in, even if the schedule changes later.
- A habit and a lights-out time are separate taps. Each can be undone. The lights-out action appears within six hours of bedtime. The goal minute counts as on time. Delay is the average positive overrun across all logged nights, including zero for on-time nights. Missing nights are excluded.
- Apple Health timing insights use recorded sleep starts from the previous 30 evenings. The app needs at least five completed nights with 2–15 hours of recorded sleep. The onboarding screen shows the in-bed window separately from recorded sleep onset. Its suggested times are rounded to the nearest 15 minutes. If average recorded sleep is under seven hours, the proposed schedule reserves seven and a half hours in bed. Users can choose their own times. A weekday comparison requires three observations of that weekday, five other nights and at least 25 minutes of difference. Times use a noon origin to avoid splitting a cluster around midnight. This signal describes recorded sleep onset. It cannot establish when someone chose to go to bed or why sleep started later.
- Weekly review covers the last seven evenings, including tonight once a check-in is made. Select one suggested habit for seven dates. A recurring late weekday, timing variability, the user's own late check-ins and consistency can inform which habit is offered. Changing the habit during a test asks before ending it. The next lesson is matched within the next unfinished section, respecting the existing subscription gate.
- Pro compares the previous seven evenings and groups the last 28 evenings by habit. Only nights with both a habit and a lights-out record enter the comparison. Two or more habits need at least three such nights each, with one clear highest on-time proportion. Ties and low counts do not produce a comparative claim. The fallback action reuses the most frequently marked habit.
- The demo in Weekly review only appears on a simulator without Health access. Its sample dates stay in the current screen. Health records remain outside persisted Redux state. Habit and lights-out records are pruned on new entries in each log. The trash control in Sleep removes both and the experiment. It leaves Apple Health intact.

## Native setup

Use the [native build instructions](../README.md). Expo prebuild generates the extension projects. Configure the approved team with the **group.fi.nyxo.app** App Group for the app, BedtimeWidget and WindDownMonitor. The widget reads only the upcoming schedule and locale. Rerun prebuild and pod install after changing native targets or their source files.

- Add Nyxo from the Home Screen widget gallery or choose its rectangular Lock Screen widget. Opening the app refreshes upcoming dates. If the timeline runs out the widget asks the user to reopen Nyxo. Dates are absolute times, so reopen after changing time zones.
- With at most eight hours to bedtime, tap **Show countdown on Lock Screen**. iOS controls delivery, duration and dismissal. Dynamic Island and the Lock Screen use ActivityKit. Supported paired watches can display the compact [Smart Stack layout](https://developer.apple.com/documentation/WidgetKit/ActivityFamily). There is no standalone watch app.
- In **App limits**, the regular wind-down length can be set independently of blocking. On a physical iPhone, the system's individual Screen Time authorization and picker control access to selected apps, categories and domains. The app writes Apple's opaque selection to shared device storage. A named ManagedSettings store applies the shields at the start of the repeating interval. The extension clears them at its end. Turning off limits discards the selection, stops monitoring and clears the named store. The regular local schedule is deliberately stable during travel.
- Before distribution, the Apple account holder must request the [Family Controls entitlement](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement) for both the app and the Device Activity Monitor. Verify provisioning for the App Group and both extensions. Installation in Simulator cannot establish approval.

## Device test before release

1. Confirm read-only Apple Health behaviour with granted, limited, empty and denied access. Compare nights spanning midnight, overlapping devices and naps. Check the original and revised goal after a restart.
2. Start and stop a Live Activity. Check the transition to wind-down with the app backgrounded and the phone locked. Check Dynamic Island, watch mirroring and the Home Screen widget. Confirm that the countdown never counts up after expiry.
3. On a test phone, choose a nonessential app. Test refusal, cancelling the picker, saving and editing the selection, changing the schedule, interval start and end across midnight, revoking access, rebooting and turning limits off during blocking. Confirm unrelated apps remain available.
4. Verify optional notifications, expired experiments, travel, the paid comparison, purchase, cancellation, restore and expiry. Use sandbox credentials only on the approved device build.
