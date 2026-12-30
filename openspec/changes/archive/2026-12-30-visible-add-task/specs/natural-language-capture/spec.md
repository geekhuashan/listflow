## MODIFIED Requirements

### Requirement: Simplified Chinese without spaces
Quick add SHALL read Simplified Chinese when `zh` is among the active languages, without spaces between words: relative days (今天, 明天, 后天, 大后天), weekdays with 下/这/本, month-day dates with an optional year or 明年, a day of this or next month (下个月5号), the month's last day (月底), the weekend as its Saturday, or today on its Sunday (周末, 下周末), times with 上午/下午/晚上/中午 and 点/半/分, "N units later" (N天后), next week and next month, repeats (每天, 每周X, 每个工作日, 每N周, 每月N号, 每年, 每隔一天 as every other day, 每月最后一天, 每月第N个周X), a date followed by 前 as the deadline, 截止 before a date, 今晚 as this evening, 今晚, 明晚, 今早 and 明早 before an hour as that half of the day, a range between two times (下午3点到5点), 有空的时候 as someday, with Chinese numerals and full-width digits. The recognised words SHALL leave the title without leaving a space between Chinese characters. A bare hour from 1 to 6 without a part of the day SHALL be in the afternoon; 一点 alone, past-week phrases (上周X), 昨天 and a passed 这周X SHALL stay text. A phrase that could name more than one day or hour SHALL stay text as a whole, never be read in part: 12 to 4 o'clock after 晚上, 每隔N天 from two up, 每周末, 每月初, 周末前, a day the month does not have or that has passed, and a day without a month; so SHALL a title in 《》 or Chinese quotation marks. The reader SHALL be downloaded only when `zh` is active and SHALL add nothing to the first load. Server-side quick add (API, email, CLI) MAY keep reading English for `zh`.

#### Scenario: Meeting tomorrow afternoon
- **WHEN** Chinese is active and the user types `明天下午3点开会`
- **THEN** the task is titled 开会 and is due tomorrow at 15:00, with one due chip over 明天下午3点

#### Scenario: Repeating run
- **WHEN** the user types `每周一三五跑步`
- **THEN** the task 跑步 repeats every Monday, Wednesday and Friday

#### Scenario: Deadline
- **WHEN** the user types `周五前交方案`
- **THEN** the task 交方案 has Friday as its deadline and no due date

#### Scenario: Tonight at eight
- **WHEN** the user types `今晚8点看电影`
- **THEN** the task 看电影 is due today at 20:00

#### Scenario: A day of next month
- **WHEN** today is 30 December and the user types `下个月5号还信用卡`
- **THEN** the task 还信用卡 is due on 5 January

#### Scenario: Not sure
- **WHEN** the user types `每隔两天浇花` or `今晚12点睡觉`
- **THEN** nothing is recognised and the title stays as typed

#### Scenario: Ordinary words
- **WHEN** the user types `早一点出门`
- **THEN** nothing is recognised and the title stays 早一点出门

#### Scenario: Not for others
- **WHEN** Chinese is not among the active languages
- **THEN** the reader is never downloaded and `明天买牛奶` stays text
