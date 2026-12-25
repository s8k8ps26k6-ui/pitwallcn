// Official local dates and wall times. No OpenF1 IDs belong in this preview.
export const calendarSources = [
  ["FIA 赛历", "https://www.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced"],
  ["F1 冲刺周末", "https://corp.formula1.com/2027-calendar-announced-with-10-sprint-events/"],
  ["FIA 赛段时间", "https://www.fia.com/events/fia-formula-one-world-championship/season-2027/2027-fia-formula-1-start-times"],
  ["F1 正赛时间", "https://www.formula1.com/en/latest/article/official-grand-prix-start-times-for-2027-f1-season-confirmed.1rQfmyNMmlfKoSXqRXuP6G"],
] as const;

const standard = ["一练", "二练", "三练", "排位赛", "正赛"];
const sprint = ["一练", "冲刺排位赛", "冲刺赛", "排位赛", "正赛"];
const regularHours = "13:30 17:00 12:30 16:00 15:00";
const sprintHours = "12:30 16:30 12:00 16:00 15:00";

// Slug, host, GP name, venue, IANA zone, first local day, format, local starts.
const weekends = [
  ["bahrain", "Bahrain", "巴林", "萨基尔", "Asia/Bahrain", "03-12", sprint, "14:30 18:30 15:00 19:00 18:00"],
  ["saudi-arabia", "Saudi Arabia", "沙特阿拉伯", "吉达", "Asia/Riyadh", "03-19", standard, "16:30 20:00 16:30 20:00 21:00"],
  ["australia", "Australia", "澳大利亚", "墨尔本", "Australia/Melbourne", "04-02", sprint, sprintHours],
  ["japan", "Japan", "日本", "铃鹿", "Asia/Tokyo", "04-09", sprint, "11:30 15:30 11:00 15:00 15:00"],
  ["china", "China", "中国", "上海", "Asia/Shanghai", "04-16", standard, regularHours],
  ["miami", "United States", "迈阿密", "迈阿密", "America/New_York", "04-30", standard, "13:30 17:00 12:30 16:00 16:00"],
  ["canada", "Canada", "加拿大", "蒙特利尔", "America/Toronto", "05-21", sprint, sprintHours],
  ["monaco", "Monaco", "摩纳哥", "蒙特卡洛", "Europe/Monaco", "06-04", sprint, sprintHours],
  ["portugal", "Portugal", "葡萄牙", "波尔蒂芒", "Europe/Lisbon", "06-18", standard, regularHours],
  ["great-britain", "United Kingdom", "英国", "银石", "Europe/London", "07-02", sprint, sprintHours],
  ["austria", "Austria", "奥地利", "施皮尔贝格", "Europe/Vienna", "07-09", standard, regularHours],
  ["belgium", "Belgium", "比利时", "斯帕", "Europe/Brussels", "07-23", standard, regularHours],
  ["hungary", "Hungary", "匈牙利", "布达佩斯", "Europe/Budapest", "07-30", standard, regularHours],
  ["italy", "Italy", "意大利", "蒙扎", "Europe/Rome", "09-03", sprint, sprintHours],
  ["madrid", "Spain", "西班牙", "马德里", "Europe/Madrid", "09-10", standard, regularHours],
  ["azerbaijan", "Azerbaijan", "阿塞拜疆", "巴库", "Asia/Baku", "09-24", standard, "12:30 16:00 12:30 16:00 15:00"],
  ["turkey", "Türkiye", "土耳其", "伊斯坦布尔", "Europe/Istanbul", "10-01", standard, regularHours],
  ["singapore", "Singapore", "新加坡", "新加坡", "Asia/Singapore", "10-08", standard, "17:30 21:00 17:30 21:00 20:00"],
  ["united-states", "United States", "美国", "奥斯汀", "America/Chicago", "10-22", standard, "12:30 16:00 12:30 16:00 15:00"],
  ["mexico", "Mexico", "墨西哥城", "墨西哥城", "America/Mexico_City", "10-29", standard, "11:30 15:00 11:30 15:00 14:00"],
  ["sao-paulo", "Brazil", "圣保罗", "圣保罗", "America/Sao_Paulo", "11-05", sprint, "11:30 15:30 11:00 15:00 14:00"],
  ["las-vegas", "United States", "拉斯维加斯", "拉斯维加斯", "America/Los_Angeles", "11-18", standard, "16:30 20:00 16:30 20:00 20:00"],
  ["qatar", "Qatar", "卡塔尔", "卢赛尔", "Asia/Qatar", "12-03", sprint, "16:30 20:30 17:00 21:00 19:00"],
  ["abu-dhabi", "United Arab Emirates", "阿布扎比", "亚斯码头", "Asia/Dubai", "12-10", sprint, "13:30 17:30 14:00 18:00 17:00"],
] as const;

const beijing = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export const calendar2027 = weekends.map(
  ([slug, country, name, venue, timeZone, start, format, hours], index) => {
    const starts = hours.split(" ");
    const zone = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" });
    const sessions = format.map((label, i) => {
      // Day offsets also apply to the Thursday–Saturday Las Vegas weekend.
      const day = Date.parse("2027-" + start) + Math.floor(i / 2) * 86_400_000;
      const date = new Date(day).toISOString().slice(0, 10);
      // All published starts are after the local clock change. Resolve each day
      // separately, since Melbourne switches from AEDT to AEST on race Sunday.
      const offset = zone.formatToParts(day + 12 * 3_600_000)
        .find((part) => part.type === "timeZoneName")!.value.slice(3);
      const startTime = date + "T" + starts[i] + ":00" + (offset || "Z");
      const parts = Object.fromEntries(beijing.formatToParts(new Date(startTime))
        .map(({ type, value }) => [type, value]));
      return {
        label, date, time: starts[i], startTime,
        beijingDate: parts.month + "/" + parts.day,
        beijingTime: parts.hour + ":" + parts.minute,
      };
    });
    const race = sessions[4];
    const end = race.date.slice(5);
    return {
      eventId: slug + "-gp-2027", round: index + 1, country,
      name: name + "大奖赛", venue, timeZone, sessions, race,
      isSprint: format === sprint, needsHomologation: slug === "turkey",
      dates: start.replace("-", "/") + " – " + (start.slice(0, 2) === end.slice(0, 2)
        ? end.slice(3) : end.replace("-", "/")),
    };
  },
);

export type PreviewRace = (typeof calendar2027)[number];

export function previewRace(eventId: string) {
  return calendar2027.find((race) => race.eventId === eventId);
}
