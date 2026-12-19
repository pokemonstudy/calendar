const events = {
  "2026-03-02": [{ type: "event", title: "입학식 및 개학식", note: "새 학기 첫날, 학급 안내 확인" }],
  "2026-03-13": [{ type: "event", title: "동아리 오리엔테이션", note: "아틀라스 활동 계획 공유" }],
  "2026-04-10": [{ type: "exam", title: "영어 듣기평가", note: "학년별 시험 시간 확인" }],
  "2026-04-22": [{ type: "event", title: "과학의 날 행사", note: "체험 부스 및 탐구 활동" }],
  "2026-05-05": [{ type: "event", title: "어린이날", note: "공휴일" }],
  "2026-05-15": [{ type: "event", title: "스승의 날", note: "감사 편지 쓰기 활동" }],
  "2026-06-05": [{ type: "진로 탐색 활동", note: "관심 분야 발표 준비" }],
  "2026-06-24": [{ type: "exam", title: "기말고사 준비 기간", note: "과목별 범위 확인" }],
  "2026-07-01": [{ type: "exam", title: "1학기 기말고사", note: "국어, 수학, 영어" }],
  "2026-07-02": [{ type: "exam", title: "1학기 기말고사", note: "사회, 과학, 역사" }],
  "2026-07-17": [{ type: "event", title: "여름방학식", note: "방학 생활 안내" }],
  "2026-08-20": [{ type: "event", title: "2학기 개학식", note: "정상 등교" }],
  "2026-09-18": [{ type: "event", title: "학교 축제", note: "공연 및 부스 운영" }],
  "2026-10-09": [{ type: "event", title: "한글날", note: "공휴일" }],
  "2026-10-23": [{ type: "event", title: "체육대회", note: "학급별 경기 일정 확인" }],
  "2026-11-11": [{ type: "exam", title: "2학기 수행평가 마감", note: "제출 과제 점검" }],
  "2026-12-14": [{ type: "exam", title: "2학기 기말고사", note: "전 학년 시험" }],
  "2026-12-31": [{ type: "event", title: "겨울방학식", note: "생활기록부 확인" }],
};

const meals = {
  1: ["현미밥", "소고기미역국", "닭갈비", "콩나물무침", "배추김치"],
  2: ["보리밥", "감자탕", "계란말이", "오이무침", "깍두기"],
  3: ["카레라이스", "유부장국", "치킨텐더", "샐러드", "요구르트"],
  4: ["흑미밥", "순두부찌개", "돼지불고기", "상추겉절이", "배추김치"],
  5: ["김치볶음밥", "어묵국", "만두튀김", "단무지", "과일"],
};

const defaultSubjectsByGrade = {
  1: ["국어", "수학", "영어", "과학", "사회", "체육"],
  2: ["수학", "영어", "역사", "국어", "기술가정", "미술"],
  3: ["영어", "과학", "수학", "국어", "사회", "음악"],
};

// Timetables are stored per "grade-class" key, and per weekday (1=월 ... 5=금)
let timetables = JSON.parse(localStorage.getItem("atlas-timetables") || "null");
if (!timetables) {
  timetables = {};
  // initialize default for grades 1-3 and classes 1-4, weekdays 1-5
  for (let g = 1; g <= 3; g += 1) {
    for (let c = 1; c <= 4; c += 1) {
      const key = `${g}-${c}`;
      timetables[key] = {};
      for (let d = 1; d <= 5; d += 1) {
        timetables[key][d] = defaultSubjectsByGrade[g].slice();
      }
    }
  }
  localStorage.setItem("atlas-timetables", JSON.stringify(timetables));
}

// Date-specific timetable overrides take precedence over the recurring weekday timetable.
let dateTimetables = JSON.parse(localStorage.getItem("atlas-date-timetables") || "{}");
let dateMemos = JSON.parse(localStorage.getItem("atlas-date-memos") || "{}");

const calendarGrid = document.querySelector("#calendarGrid");
const monthLabel = document.querySelector("#monthLabel");
const selectedDateLabel = document.querySelector("#selectedDateLabel");
const eventList = document.querySelector("#eventList");
const timetableList = document.querySelector("#timetableList");
const mealList = document.querySelector("#mealList");
const timetableSection = timetableList.closest(".info-section");
const mealSection = mealList.closest(".info-section");
const mealTag = document.querySelector("#mealTag");
const classLabel = document.querySelector("#classLabel");
const gradeSelect = document.querySelector("#gradeSelect");
const classSelect = document.querySelector("#classSelect");
const searchInput = document.querySelector("#searchInput");
const reminderList = document.querySelector("#reminderList");
const reminderDialog = document.querySelector("#reminderDialog");
const reminderForm = document.querySelector("#reminderForm");
const reminderNameInput = document.querySelector("#reminderName");
const reminderTimeInput = document.querySelector("#reminderTime");
const reminderTimePreview = document.querySelector("#reminderTimePreview");
const reminderDatePreview = document.querySelector("#reminderDatePreview");
const audioStatus = document.querySelector("#audioStatus");
const alarmAlertDialog = document.querySelector("#alarmAlertDialog");
const alarmAlertList = document.querySelector("#alarmAlertList");
const editTimetableButton = document.querySelector("#editTimetable");
const dateMemoInput = document.querySelector("#dateMemo");
const memoStatus = document.querySelector("#memoStatus");
const saveMemoButton = document.querySelector("#saveMemo");
const deleteMemoButton = document.querySelector("#deleteMemo");

let currentDate = new Date();
let selectedDate = new Date();
let reminders = JSON.parse(localStorage.getItem("atlas-reminders") || "[]").map((item) => {
  const time = item.time || "";
  return {
    ...item,
    time,
    notified: Boolean(item.notified) || !time || reminderTimeHasPassed({ date: item.date, time }),
  };
});
let audioContext;

function toKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(date) {
  return date.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
}

function normalizeSearchText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[./]/g, "-")
    .replace(/년/g, "-")
    .replace(/월/g, "-")
    .replace(/일/g, "");
}

function parseSearchDate(query) {
  const koreanDate = String(query || "").trim().match(
    /^(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일$/,
  );
  if (koreanDate) {
    const year = Number(koreanDate[1] || Object.keys(events)[0]?.slice(0, 4));
    if (year) {
      return new Date(year, Number(koreanDate[2]) - 1, Number(koreanDate[3]));
    }
  }

  const normalized = normalizeSearchText(query);
  let match = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  match = normalized.match(/^(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const year = Object.keys(events)[0]?.slice(0, 4);
    if (year) {
      return new Date(Number(year), Number(match[1]) - 1, Number(match[2]));
    }
  }

  return null;
}

function findSearchMatch(query) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return null;

  const parsedDate = parseSearchDate(query);
  if (
    parsedDate
    && !Number.isNaN(parsedDate.getTime())
    && parsedDate.getMonth() >= 0
  ) {
    const key = toKey(parsedDate);
    const [year, month, day] = key.split("-").map(Number);
    if (
      parsedDate.getFullYear() === year
      && parsedDate.getMonth() + 1 === month
      && parsedDate.getDate() === day
    ) {
      return parsedDate;
    }
  }

  const memoKeys = Object.keys(dateMemos).sort();
  for (const key of memoKeys) {
    if (normalizeSearchText(`${key} ${dateMemos[key]}`).includes(normalizedQuery)) {
      const [year, month, day] = key.split("-").map(Number);
      return new Date(year, month - 1, day);
    }
  }

  const eventKeys = Object.keys(events).sort();
  for (const key of eventKeys) {
    const searchable = [
      key,
      ...events[key].map((event) => `${event.title || ""} ${event.note || ""}`),
    ].join(" ");
    if (normalizeSearchText(searchable).includes(normalizedQuery)) {
      const [year, month, day] = key.split("-").map(Number);
      return new Date(year, month - 1, day);
    }
  }

  const mealYear = Object.keys(events)[0]?.slice(0, 4);
  if (mealYear) {
    for (
      let date = new Date(Number(mealYear), 0, 1);
      date.getFullYear() === Number(mealYear);
      date.setDate(date.getDate() + 1)
    ) {
      const meal = meals[date.getDay()] || [];
      if (
        normalizeSearchText([toKey(date), ...meal].join(" "))
          .includes(normalizedQuery)
      ) {
        return new Date(date);
      }
    }
  }

  return null;
}

function getReminderTimestamp(reminder) {
  const [year, month, day] = reminder.date.split("-").map(Number);
  const [hour, minute] = (reminder.time || "09:00").split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute).getTime();
}

function reminderTimeHasPassed(reminder) {
  const now = new Date();
  const currentMinute = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
  ).getTime();
  return getReminderTimestamp(reminder) < currentMinute;
}

function getDefaultReminderTime(date) {
  const now = new Date();
  if (toKey(date) !== toKey(now)) return "09:00";

  const nextTime = new Date(now);
  nextTime.setHours(now.getHours() + 1, 0, 0, 0);
  return `${String(nextTime.getHours()).padStart(2, "0")}:${String(nextTime.getMinutes()).padStart(2, "0")}`;
}

function getDefaultReminderName(date) {
  return events[toKey(date)]?.[0]?.title || "개인 일정 확인";
}

function activateReminderAudio() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    audioStatus.textContent = "이 브라우저는 소리 알림을 지원하지 않습니다.";
    return;
  }

  if (!audioContext) {
    try {
      audioContext = new AudioContextConstructor();
    } catch (error) {
      console.error("소리 알림을 초기화하지 못했습니다.", error);
      audioStatus.textContent = "소리 알림을 시작할 수 없습니다. 브라우저 설정을 확인해 주세요.";
      return;
    }
  }

  if (audioContext.state === "running") {
    audioStatus.textContent = "소리 알림이 준비되었습니다. 알림 시간까지 페이지를 열어 두세요.";
    return;
  }

  audioContext.resume().then(() => {
    audioStatus.textContent = "소리 알림이 준비되었습니다. 알림 시간까지 페이지를 열어 두세요.";
  }).catch((error) => {
    console.error("소리 알림을 활성화하지 못했습니다.", error);
    audioStatus.textContent = "소리를 재생할 수 없습니다. 브라우저의 소리 설정을 확인해 주세요.";
  });
}

function playReminderSound() {
  if (!audioContext) {
    audioStatus.textContent = "소리 알림을 사용할 수 없습니다. 알림 설정 버튼을 눌러 소리를 활성화해 주세요.";
    return;
  }

  if (audioContext.state !== "running") {
    audioContext.resume().then(() => {
      if (audioContext.state === "running") {
        playReminderSound();
      } else {
        audioStatus.textContent = "브라우저가 소리 재생을 차단했습니다. 페이지에서 소리를 활성화해 주세요.";
      }
    }).catch((error) => {
      console.error("알림 소리를 재생하지 못했습니다.", error);
      audioStatus.textContent = "알림 소리를 재생하지 못했습니다. 브라우저의 소리 설정을 확인해 주세요.";
    });
    return;
  }

  [880, 660, 880].forEach((frequency, index) => {
    const startTime = audioContext.currentTime + index * 0.28;
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, startTime);
    volume.gain.exponentialRampToValueAtTime(0.2, startTime + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.2);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.22);
  });
  audioStatus.textContent = "알림 시간이 되어 소리 알림을 재생했습니다.";
}

function renderCalendar() {
  const searchValue = searchInput.value.trim();
  const query = searchValue.toLowerCase();
  const searchedDate = parseSearchDate(searchValue);
  const searchedDateKey = searchedDate ? toKey(searchedDate) : null;
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startDate = new Date(year, month, 1 - firstDay.getDay());

  monthLabel.textContent = `${year}년 ${month + 1}월`;
  calendarGrid.innerHTML = "";

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);
    const key = toKey(date);
    const dayEvents = events[key] || [];
    const dayMeal = meals[date.getDay()];
    const dayMemo = dateMemos[key] || "";
    const searchable = [key, ...dayEvents.map((event) => `${event.title} ${event.note}`), ...(dayMeal || []), dayMemo]
      .join(" ")
      .toLowerCase();
    const matches = !query || searchable.includes(query) || key === searchedDateKey;

    const button = document.createElement("button");
    button.className = "day-cell";
    if (date.getMonth() !== month) button.classList.add("other-month");
    if (key === toKey(new Date())) button.classList.add("today");
    if (key === toKey(selectedDate)) button.classList.add("selected");
    if (key === searchedDateKey) button.classList.add("search-match");
    if (!matches) button.style.opacity = "0.35";

    button.innerHTML = `
      <span class="day-number">${date.getDate()}</span>
      ${dayEvents.length
        ? `<span class="chips">${dayEvents.map((event) => `<span class="chip ${event.type}">${event.title}</span>`).join("")}</span>`
        : ""}
      ${dayMemo ? '<span class="memo-chip">메모</span>' : ""}
    `;

    button.addEventListener("click", () => {
      selectedDate = date;
      currentDate = new Date(date.getFullYear(), date.getMonth(), 1);
      render();
    });

    calendarGrid.append(button);
  }
}

function renderDetails() {
  const key = toKey(selectedDate);
  const dayEvents = events[key] || [];
  selectedDateLabel.textContent = formatDate(selectedDate);

  const memo = dateMemos[key] || "";
  dateMemoInput.value = memo;
  memoStatus.textContent = memo ? "저장됨" : "메모 없음";
  deleteMemoButton.disabled = !memo;

  eventList.innerHTML = dayEvents.length
    ? dayEvents
        .map((event) => `<div class="event-item"><strong>${event.title}</strong><span>${event.note}</span></div>`)
        .join("")
    : '<p class="empty">등록된 학교 일정이 없습니다.</p>';

  const grade = gradeSelect.value;
  const klass = classSelect.value;
  classLabel.textContent = `${grade}학년 ${klass}반`;

  // A one-day override wins over the recurring timetable for this weekday.
  const weekday = selectedDate.getDay(); // 0..6
  const isWeekend = weekday === 0 || weekday === 6;
  timetableSection.hidden = isWeekend;
  mealSection.hidden = isWeekend;
  if (isWeekend) {
    timetableList.innerHTML = "";
    mealTag.textContent = "";
    mealList.innerHTML = "";
    return;
  }

  const ttKey = `${grade}-${klass}`;
  const dateTimetableKey = `${key}-${ttKey}`;
  const timetable = dateTimetables[dateTimetableKey]
    || (timetables[ttKey] && timetables[ttKey][weekday])
    || defaultSubjectsByGrade[grade]
    || [];
  timetableList.innerHTML = timetable
    .map((subject, index) => `<li><b>${index + 1}교시</b><span>${subject}</span></li>`)
    .join("");

  const meal = meals[selectedDate.getDay()];
  mealTag.textContent = selectedDate.getDay() === 0 || selectedDate.getDay() === 6 ? "주말" : "중식";
  mealList.innerHTML = meal
    ? meal.map((item) => `<li><span>${item}</span></li>`).join("")
    : '<li class="empty">급식이 없는 날입니다.</li>';
}

function renderReminders() {
  reminderList.replaceChildren();
  if (reminders.length === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.className = "empty";
    emptyMessage.textContent = "설정된 알림이 없습니다.";
    reminderList.append(emptyMessage);
    return;
  }

  reminders.forEach((item) => {
    const row = document.createElement("li");
    const date = document.createElement("span");
    const name = document.createElement("strong");
    const time = document.createElement("time");
    const status = document.createElement("span");

    date.textContent = item.date;
    name.textContent = item.title;
    time.textContent = item.time || "시간 미설정";
    if (item.time) time.dateTime = `${item.date}T${item.time}`;
    status.textContent = item.notified ? "완료" : "대기 중";
    row.append(date, name, time, status);
    reminderList.append(row);
  });
}

function checkReminders() {
  const removedOldReminders = removePreviousDayReminders();
  const dueReminders = reminders.filter((item) => !item.notified && getReminderTimestamp(item) <= Date.now());
  if (dueReminders.length === 0) {
    if (removedOldReminders) renderReminders();
    return;
  }

  dueReminders.forEach((item) => {
    item.notified = true;
  });
  saveReminders();
  renderReminders();
  showAlarmAlert(dueReminders);
  playReminderSound();
}

function showAlarmAlert(dueReminders) {
  dueReminders.forEach((reminder) => {
    const item = document.createElement("li");
    item.textContent = reminder.title;
    alarmAlertList.append(item);
  });

  if (!alarmAlertDialog.open) alarmAlertDialog.showModal();
}

function removePreviousDayReminders() {
  const today = toKey(new Date());
  const remaining = reminders.filter((item) => item.date >= today);
  if (remaining.length === reminders.length) return false;

  reminders = remaining;
  saveReminders();
  return true;
}

function saveReminders() {
  localStorage.setItem("atlas-reminders", JSON.stringify(reminders));
}

function saveTimetables() {
  localStorage.setItem("atlas-timetables", JSON.stringify(timetables));
}

function saveDateTimetables() {
  localStorage.setItem("atlas-date-timetables", JSON.stringify(dateTimetables));
}

function saveDateMemos() {
  localStorage.setItem("atlas-date-memos", JSON.stringify(dateMemos));
}

function openTimetableEditor() {
  const grade = gradeSelect.value;
  const klass = classSelect.value;
  const key = `${grade}-${klass}`;
  const selectedDateKey = toKey(selectedDate);

  // default weekday is the currently selected date's weekday
  const defaultWeekday = selectedDate.getDay();
  const currentDateTimetableKey = `${selectedDateKey}-${key}`;

  // Prefer an existing one-day override when opening the editor.
  const currentWeekSubjects = dateTimetables[currentDateTimetableKey]
    ? dateTimetables[currentDateTimetableKey].slice()
    : (timetables[key] && timetables[key][defaultWeekday])
      ? timetables[key][defaultWeekday].slice()
      : defaultSubjectsByGrade[grade].slice();

  // build editor UI inside timetableList
  timetableList.innerHTML = "";

  const editorForm = document.createElement("div");
  editorForm.style.display = "grid";
  editorForm.style.gap = "8px";

  // weekday selector
  const weekdayWrap = document.createElement("div");
  weekdayWrap.style.display = "flex";
  weekdayWrap.style.gap = "8px";
  weekdayWrap.style.alignItems = "center";
  weekdayWrap.innerHTML = `<label style="font-weight:800;color:#647083;">요일:</label>`;
  const weekdaySelect = document.createElement("select");
  const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
  for (let d = 1; d <= 5; d += 1) {
    const opt = document.createElement("option");
    opt.value = String(d);
    opt.textContent = dayNames[d];
    if (d === defaultWeekday) opt.selected = true;
    weekdaySelect.appendChild(opt);
  }
  weekdayWrap.appendChild(weekdaySelect);

  // checkbox: apply to all weekdays
  const applyAllWrap = document.createElement("label");
  applyAllWrap.style.display = "inline-flex";
  applyAllWrap.style.alignItems = "center";
  applyAllWrap.style.gap = "8px";
  const applyAllCheckbox = document.createElement("input");
  applyAllCheckbox.type = "checkbox";
  applyAllCheckbox.id = "applyAllWeekdays";
  applyAllWrap.appendChild(applyAllCheckbox);
  const applyAllText = document.createElement("span");
  applyAllText.textContent = "평일 전체에 적용";
  applyAllText.style.color = "#647083";
  applyAllText.style.fontWeight = "800";
  applyAllWrap.appendChild(applyAllText);

  const topRow = document.createElement("div");
  topRow.style.display = "flex";
  topRow.style.gap = "12px";
  topRow.style.alignItems = "center";
  topRow.appendChild(weekdayWrap);
  topRow.appendChild(applyAllWrap);
  editorForm.appendChild(topRow);

  // optional one-day override for the selected calendar date
  const oneDayWrap = document.createElement("label");
  oneDayWrap.style.display = "inline-flex";
  oneDayWrap.style.alignItems = "center";
  oneDayWrap.style.gap = "8px";
  const oneDayCheckbox = document.createElement("input");
  oneDayCheckbox.type = "checkbox";
  oneDayCheckbox.checked = Boolean(dateTimetables[currentDateTimetableKey]);
  oneDayWrap.appendChild(oneDayCheckbox);
  const oneDayText = document.createElement("span");
  oneDayText.textContent = `${selectedDateKey} 하루만 적용`;
  oneDayText.style.color = "#647083";
  oneDayText.style.fontWeight = "800";
  oneDayWrap.appendChild(oneDayText);
  editorForm.appendChild(oneDayWrap);

  // scope select (this class / same grade all classes / all classes)
  const scopeWrap = document.createElement("div");
  scopeWrap.style.display = "flex";
  scopeWrap.style.gap = "8px";
  scopeWrap.style.alignItems = "center";
  scopeWrap.innerHTML = `
    <label style="font-weight:800;color:#647083;">적용 범위:</label>
  `;
  const scopeSelect = document.createElement("select");
  scopeSelect.innerHTML = `
    <option value="this">현재 반만</option>
    <option value="grade">같은 학년 전체</option>
    <option value="all">모든 반</option>
  `;
  scopeWrap.appendChild(scopeSelect);
  editorForm.appendChild(scopeWrap);

  // inputs for periods (initially for the selected weekday)
  const periodContainer = document.createElement("div");
  periodContainer.style.display = "grid";
  periodContainer.style.gap = "8px";
  function buildPeriodInputs(subjectsArray) {
    periodContainer.innerHTML = "";
    subjectsArray.forEach((subj, idx) => {
      const row = document.createElement("div");
      row.style.display = "flex";
      row.style.gap = "8px";

      const label = document.createElement("b");
      label.textContent = `${idx + 1}교시`;
      label.style.minWidth = "56px";
      const input = document.createElement("input");
      input.value = subj;
      input.style.flex = "1";
      input.dataset.period = idx;

      row.appendChild(label);
      row.appendChild(input);
      periodContainer.appendChild(row);
    });
  }

  buildPeriodInputs(currentWeekSubjects);
  editorForm.appendChild(periodContainer);

  function updateEditorMode() {
    weekdaySelect.disabled = oneDayCheckbox.checked;
    applyAllCheckbox.disabled = oneDayCheckbox.checked;
  }

  oneDayCheckbox.addEventListener("change", () => {
    if (oneDayCheckbox.checked) {
      const subjects = dateTimetables[currentDateTimetableKey]
        ? dateTimetables[currentDateTimetableKey].slice()
        : (timetables[key] && timetables[key][defaultWeekday])
          ? timetables[key][defaultWeekday].slice()
          : defaultSubjectsByGrade[grade].slice();
      buildPeriodInputs(subjects);
    } else {
      const weekday = Number(weekdaySelect.value);
      const subjects = (timetables[key] && timetables[key][weekday])
        ? timetables[key][weekday].slice()
        : defaultSubjectsByGrade[grade].slice();
      buildPeriodInputs(subjects);
    }
    updateEditorMode();
  });

  updateEditorMode();

  // action buttons
  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.gap = "8px";

  const saveBtn = document.createElement("button");
  saveBtn.textContent = "저장";
  saveBtn.className = "primary-button";

  const cancelBtn = document.createElement("button");
  cancelBtn.textContent = "취소";
  cancelBtn.className = "text-button";

  actions.appendChild(saveBtn);
  actions.appendChild(cancelBtn);
  editorForm.appendChild(actions);

  timetableList.appendChild(editorForm);

  // when weekday selection changes, load that weekday's subjects into inputs
  weekdaySelect.addEventListener("change", () => {
    const wd = Number(weekdaySelect.value);
    const subs = (timetables[key] && timetables[key][wd]) ? timetables[key][wd].slice() : defaultSubjectsByGrade[grade].slice();
    buildPeriodInputs(subs);
  });

  cancelBtn.addEventListener("click", () => {
    renderDetails();
  });

  saveBtn.addEventListener("click", () => {
    // collect values
    const inputs = periodContainer.querySelectorAll('input[data-period]');
    const newSubjects = Array.from(inputs).map((inp) => (inp.value || "").trim());
    const scope = scopeSelect.value;
    const applyAll = applyAllCheckbox.checked && !oneDayCheckbox.checked;
    const chosenWeekday = Number(weekdaySelect.value);

    function applyToKey(g, c) {
      const target = `${g}-${c}`;
      if (oneDayCheckbox.checked) {
        dateTimetables[`${selectedDateKey}-${target}`] = newSubjects.slice();
        return;
      }
      if (!timetables[target]) timetables[target] = {};
      if (applyAll) {
        for (let d = 1; d <= 5; d += 1) {
          timetables[target][d] = newSubjects.slice();
        }
      } else {
        timetables[target][chosenWeekday] = newSubjects.slice();
      }
    }

    if (scope === "this") {
      applyToKey(grade, klass);
    } else if (scope === "grade") {
      const classOptions = Array.from(classSelect.querySelectorAll("option")).map((o) => o.value);
      classOptions.forEach((c) => applyToKey(grade, c));
    } else if (scope === "all") {
      const classOptions = Array.from(classSelect.querySelectorAll("option")).map((o) => o.value);
      for (let g = 1; g <= 3; g += 1) {
        classOptions.forEach((c) => applyToKey(g, c));
      }
    }

    saveTimetables();
    saveDateTimetables();
    renderDetails();
  });
}

function render() {
  renderCalendar();
  renderDetails();
  renderReminders();
}

document.querySelector("#prevMonth").addEventListener("click", () => {
  currentDate.setMonth(currentDate.getMonth() - 1);
  renderCalendar();
});

document.querySelector("#nextMonth").addEventListener("click", () => {
  currentDate.setMonth(currentDate.getMonth() + 1);
  renderCalendar();
});

document.querySelector("#reminderButton").addEventListener("click", () => {
  activateReminderAudio();
  reminderNameInput.value = getDefaultReminderName(selectedDate);
  reminderTimeInput.value = getDefaultReminderTime(selectedDate);
  reminderDatePreview.textContent = `알림 날짜: ${formatDate(selectedDate)}`;
  reminderTimePreview.textContent = `설정 시각: ${reminderTimeInput.value}`;
  reminderNameInput.setCustomValidity("");
  reminderTimeInput.setCustomValidity("");
  reminderDialog.showModal();
});

reminderNameInput.addEventListener("input", () => {
  reminderNameInput.setCustomValidity("");
});

reminderTimeInput.addEventListener("input", () => {
  reminderTimeInput.setCustomValidity("");
  reminderTimePreview.textContent = reminderTimeInput.value
    ? `설정 시각: ${reminderTimeInput.value}`
    : "알림 시간을 선택해 주세요.";
});

document.querySelector("#cancelReminder").addEventListener("click", () => {
  reminderDialog.close();
});

document.querySelector("#dismissAlarmAlert").addEventListener("click", () => {
  alarmAlertDialog.close();
});

alarmAlertDialog.addEventListener("close", () => {
  alarmAlertList.replaceChildren();
});

reminderForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const key = toKey(selectedDate);
  const title = reminderNameInput.value.trim();
  if (!title) {
    reminderNameInput.setCustomValidity("알림명을 입력해 주세요.");
    reminderNameInput.reportValidity();
    return;
  }

  const reminder = { date: key, title, time: reminderTimeInput.value };
  if (reminders.some((item) => item.date === key && item.title === title && item.time === reminder.time)) {
    audioStatus.textContent = "같은 날짜와 시간에 동일한 알림이 이미 설정되어 있습니다.";
    return;
  }

  const reminderTimePassed = reminderTimeHasPassed(reminder);
  reminders.push({ ...reminder, notified: reminderTimePassed });
  saveReminders();
  renderReminders();
  if (reminderTimePassed) {
    audioStatus.textContent = "선택한 시각이 지나 이 알림은 울리지 않습니다.";
  } else {
    audioStatus.textContent = audioContext?.state === "running"
      ? "알림을 저장했습니다. 소리가 나도록 페이지를 열어 두세요."
      : "알림을 저장했습니다. 소리를 활성화하려면 알림 설정 버튼을 눌러 주세요.";
  }
  reminderDialog.close();
});

document.querySelector("#clearReminders").addEventListener("click", () => {
  reminders = [];
  saveReminders();
  renderReminders();
});

gradeSelect.addEventListener("change", renderDetails);
classSelect.addEventListener("change", renderDetails);
searchInput.addEventListener("input", () => {
  const match = findSearchMatch(searchInput.value.trim());
  if (match) {
    selectedDate = match;
    currentDate = new Date(match.getFullYear(), match.getMonth(), 1);
    render();
  } else {
    renderCalendar();
  }
});
editTimetableButton.addEventListener("click", openTimetableEditor);

saveMemoButton.addEventListener("click", () => {
  const key = toKey(selectedDate);
  const memo = dateMemoInput.value.trim();
  if (!memo) {
    delete dateMemos[key];
  } else {
    dateMemos[key] = dateMemoInput.value.trim();
  }
  saveDateMemos();
  render();
});

deleteMemoButton.addEventListener("click", () => {
  const key = toKey(selectedDate);
  delete dateMemos[key];
  saveDateMemos();
  render();
});

document.addEventListener("visibilitychange", checkReminders);
window.setInterval(checkReminders, 1000);
checkReminders();
render();
