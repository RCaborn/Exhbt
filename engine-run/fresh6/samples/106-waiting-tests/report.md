# COMP2 Group Software Project - Individual Report

Module: Software Engineering Group Project (Level 5)
Team 7. Our product: a web booking system for a student union's rehearsal rooms.
My role: testing and continuous integration.

## 1. Introduction

Our team of four built a booking site where societies can register, search for a free rehearsal room, book it, cancel, upload a photo of their group and (for admins) run a usage report. Aisha did the database and API, Tom did the front end, Priya did authentication and deployment, and I did testing. This report is about my part only. Where I mention other people's work it is to explain what my tests were testing.

## 2. The problem

By week 6 we had eight end-to-end browser tests running in CI (GitHub Actions) on every push. They kept going red for no reason. Someone would push a change to the CSS and `test_add_booking` would fail, then pass when they pressed re-run. After a while people stopped reading the failures and just re-ran until green, which defeats the point of having tests.

I looked at how the tests were written. Almost every step was followed by `time.sleep(2)` to give the page time to load. If the runner was slow that day, 2 seconds wasn't enough and the test failed. If the runner was fast, we waited for nothing.

## 3. What I changed

I replaced every fixed sleep with an explicit wait (Selenium's `WebDriverWait` with `expected_conditions`), so the test carries on as soon as the button or message it needs is there, and only fails if it has not appeared after 10 seconds. I also gave each test its own freshly seeded database, because `test_cancel_booking` had been relying on a booking made by another test.

## 4. How I measured it

To separate flaky failures from real bugs I froze the code at one commit (a41f9c) and triggered the whole suite 50 times with the old tests, then two weeks later 50 times with the new ones against the same application commit. Because the application did not change, any failure is the test's fault (or the runner's). GitHub gave us two runners, which I've labelled gh-1 and gh-2. All results went into `ci_results.csv`, one row per test per run. A few tests are marked skipped (the browser failed to start) and a few have no time recorded. Where a new test hit the 10 second limit the time column often says "timeout".

## 5. Results

With the old suite, 44 of 396 test executions failed (11.1%). With the new suite it was 11 of 399 (2.8%).

What matters to the team is how often a whole run goes red, since one failed test fails the run. That went from 37 of 50 runs to 11 of 50. So before, about three pushes in four went red with nothing wrong with the code.

The suite also got quicker. Taking only runs where all eight tests had a time, the median run fell from 70.9 s to 43.0 s.

Table: failures out of runs, by test (skips not counted)

| test | sleep | wait |
|---|---|---|
| add_booking | 9/49 | 0/50 |
| cancel_booking | 8/50 | 0/50 |
| upload_photo | 9/50 | 9/50 |
| register | 5/50 | 0/50 |
| search_rooms | 4/48 | 1/50 |
| admin_report | 4/49 | 0/49 |
| login | 3/50 | 1/50 |
| logout | 2/50 | 0/50 |

## 6. The test that did not improve

`test_upload_photo` failed 9 times before and 9 times after. It accounts for 9 of the 11 failures that are left. Waiting properly did not help, which tells me the problem is not the page being slow to draw. I think it is the upload itself: we send the image to a free storage service that sometimes takes longer than 10 seconds or returns an error. I tried raising the limit to 20 s locally and it still failed now and then. The fix would be to replace the storage service with a fake one in tests, which I ran out of time to do.

## 7. Limitations

The two batches ran two weeks apart, so GitHub's runners could have been faster or slower in the second one. I can't rule that out, although the size of the change makes me doubt it explains much. 50 runs is enough to see the big differences but not to say that the zeros are really zero; a test that failed 1 time in 100 could easily show 0 out of 50. Also, explicit waits and separate databases went in together, so I can't say how much of the improvement in `test_cancel_booking` is from which.

## 8. Reflection

I spent the first three weeks writing more tests when I should have been making the ones we had trustworthy. Next time I would agree as a team that a flaky test gets fixed or removed the same day. Tom was right that nobody will look at a red cross that is usually lying.

Word count: approx. 700
