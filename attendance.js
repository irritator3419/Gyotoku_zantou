import { initializeApp }
    from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";

import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    collection,
    getDocs,
    query,
    where
}
    from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

const app =
    initializeApp(firebaseConfig);

const db =
    getFirestore(app);

let currentSelectedDate = "";

const STORAGE_KEY = "mini4wd_user";

const userSelect =
    document.getElementById("userSelect");

userSelect.addEventListener("change", async () => {

    // 選択されたユーザーIDを保存
    localStorage.setItem(
        STORAGE_KEY,
        userSelect.value
    );

    await renderCalendar();

});

let currentDate = new Date();

const calendar =
    document.getElementById("calendar");

const monthLabel =
    document.getElementById("monthLabel");

async function renderCalendar() {

    calendar.innerHTML = "";

    const year =
        currentDate.getFullYear();

    const month =
        currentDate.getMonth();

    monthLabel.textContent =
        `${year}年 ${month + 1}月`;

    const headers = [
        { text: "日", cls: "sun-header" },
        { text: "月", cls: "" },
        { text: "火", cls: "" },
        { text: "水", cls: "" },
        { text: "木", cls: "" },
        { text: "金", cls: "" },
        { text: "土", cls: "sat-header" }
    ];

    headers.forEach(h => {

        const div =
            document.createElement("div");

        div.className =
            "day-header " + h.cls;

        div.textContent =
            h.text;

        calendar.appendChild(div);

    });

    const firstDay =
        new Date(year, month, 1);

    const startDay =
        firstDay.getDay();

    const lastDate =
        new Date(
            year,
            month + 1,
            0
        ).getDate();

    for (let i = 0; i < startDay; i++) {

        const blank =
            document.createElement("div");

        blank.className =
            "day blank";

        calendar.appendChild(blank);

    }

    const today = new Date();

    for (let day = 1;
        day <= lastDate;
        day++) {

        const cell =
            document.createElement("div");

        cell.className = "day";

        const dayOfWeek =
            new Date(
                year,
                month,
                day
            ).getDay();

        if (dayOfWeek === 0) {
            cell.classList.add(
                "sunday"
            );
        }

        if (dayOfWeek === 6) {
            cell.classList.add(
                "saturday"
            );
        }

        if (
            today.getFullYear() === year &&
            today.getMonth() === month &&
            today.getDate() === day
        ) {
            cell.classList.add(
                "today"
            );
        }

        cell.innerHTML =
            `<div class="day-number">${day}</div>
        <div class="day-status"></div>`;

        cell.addEventListener("click", () => {

            selectedDate.textContent =
                `${year}/${monthString}/${dayString}`;

            currentSelectedDate =
                `${year}-${monthString}-${dayString}`;

            // 前回読み込んだドキュメントIDをリセット
            currentAttendanceDocId = null;

            selectedUser.textContent =
                getUserDisplayName(
                    userSelect.value
                );

            modal.style.display = "block";
            document.body.style.overflow = "hidden";

            loadAttendance(
                currentSelectedDate,
                userSelect.value
            );
            loadAttendanceList(
                currentSelectedDate
            );

        });

        const monthString =
            String(month + 1)
                .padStart(2, "0");

        const dayString =
            String(day)
                .padStart(2, "0");

        const targetDate =
            `${year}-${monthString}-${dayString}`;

        cell.dataset.date =
            targetDate;

        calendar.appendChild(cell);

    }

    await loadCalendarStatus();

}

document
    .getElementById("prevBtn")
    .addEventListener("click", async () => {

        currentDate.setMonth(
            currentDate.getMonth() - 1
        );

        await renderCalendar();

    });

document
    .getElementById("closeBtn")
    .addEventListener("click", () => {

        modal.style.display = "none";
        document.body.style.overflow = "";

    });

document
    .getElementById("saveBtn")
    .addEventListener("click", async () => {

        const userId = userSelect.value;
        const userName = getUserDisplayName(userId);

        const status =
            document
                .getElementById("status")
                .value;

        const location =
            document
                .getElementById("location")
                .value;

        const comment =
            document
                .getElementById("comment")
                .value;

        const docId = currentAttendanceDocId
            || `${currentSelectedDate}_${userId}`;

        await setDoc(
            doc(db, "attendance", docId),
            {
                userId,
                user: userName,

                date: currentSelectedDate,
                status,
                location,
                comment
            }
        );

        modal.style.display = "none";
        document.body.style.overflow = "";

        await loadCalendarStatus();

    });

document
    .getElementById("nextBtn")
    .addEventListener("click", async () => {

        currentDate.setMonth(
            currentDate.getMonth() + 1
        );

        await renderCalendar();

    });

await loadUsers();
await loadLocations();

// 保存されているユーザーIDを復元
const savedUser = localStorage.getItem(STORAGE_KEY);

if (savedUser) {
    userSelect.value = savedUser;
}


await renderCalendar();

const modal =
    document.getElementById("modal");

const selectedDate =
    document.getElementById("selectedDate");

const selectedUser =
    document.getElementById("selectedUser");

document
    .querySelectorAll(".status-btn")
    .forEach(btn => {

        btn.addEventListener("click", () => {

            document
                .querySelectorAll(".status-btn")
                .forEach(b =>
                    b.classList.remove("selected")
                );

            btn.classList.add("selected");

            document
                .getElementById("status")
                .value =
                btn.dataset.status;

        });

    });

let currentAttendanceDocId = null;

async function loadAttendance(date, user) {

    // まずユーザーIDで検索
    let docId =
        `${date}_${user}`;

    let docRef =
        doc(
            db,
            "attendance",
            docId
        );

    let docSnap = await getDoc(docRef);

    // IDで見つからなければ旧形式の名前で検索
    if (!docSnap.exists()) {

        const userName =
            userSelect.options[
                userSelect.selectedIndex
            ].textContent;

        const oldDocId =
            `${date}_${userName}`;

        const oldDocRef = doc(
            db,
            "attendance",
            oldDocId
        );

        docSnap = await getDoc(oldDocRef);

    }

    // どちらでも見つからなければ初期化
    if (!docSnap.exists()) {

        resetForm();

        return;

    }

    // 実際に取得したドキュメントIDを保持
    currentAttendanceDocId = docSnap.id;

    const data =
        docSnap.data();

    document
        .getElementById("status")
        .value =
        data.status || "○";

    document
        .getElementById("location")
        .value =
        data.location || "";

    document
        .getElementById("comment")
        .value =
        data.comment || "";

    setStatusButton(
        data.status || "○"
    );

}

function setStatusButton(status) {

    document
        .querySelectorAll(".status-btn")
        .forEach(btn => {

            btn.classList.remove(
                "selected"
            );

            if (
                btn.dataset.status
                === status
            ) {
                btn.classList.add(
                    "selected"
                );
            }

        });

}

function resetForm() {

    document
        .getElementById("status")
        .value = "○";

    document
        .getElementById("location")
        .selectedIndex = 0;

    document
        .getElementById("comment")
        .value = "";

    setStatusButton("○");

}

async function loadAttendanceList(date) {

    const attendanceList =
        document.getElementById(
            "attendanceList"
        );

    attendanceList.innerHTML =
        "読込中...";

    // 選択した日付のデータだけ取得
    const q = query(
        collection(db, "attendance"),
        where("date", "==", date)
    );

    const snapshot =
        await getDocs(q);

    let html = "";

    snapshot.forEach(docSnap => {

        const data =
            docSnap.data();

        html += `
        <div>
            ${data.user}
            :
            ${data.status}
            &nbsp;/&nbsp;
            ${data.location || ""}
            &nbsp;/&nbsp;
            ${data.comment || ""}
        </div>
        <hr>
        `;

    });

    if (html === "") {

        html =
            "まだ登録者はいません";

    }

    attendanceList.innerHTML =
        html;

}

async function loadCalendarStatus() {

    const year =
        currentDate.getFullYear();

    const month =
        currentDate.getMonth() + 1;

    const monthString =
        String(month).padStart(2, "0");

    const startDate =
        `${year}-${monthString}-01`;

    const endDate =
        new Date(
            year,
            month,
            0
        );

    const lastDay =
        String(endDate.getDate())
            .padStart(2, "0");

    const endDateStr =
        `${year}-${monthString}-${lastDay}`;

    const q = query(
        collection(db, "attendance"),
        where("date", ">=", startDate),
        where("date", "<=", endDateStr)
    );

    const snapshot =
        await getDocs(q);

    const currentUser =
        userSelect.value;

    //日ごとの集計
    const dateSummary = {};

    snapshot.forEach(docSnap => {

        const data = docSnap.data();
        const date = data.date;

        if (!dateSummary[date]) {
            dateSummary[date] = {
                circle: 0,
                triangle: 0,
                cross: 0,
                myStatus: null
            };
        }

        switch (data.status) {
            case "○":
                dateSummary[date].circle++;
                break;
            case "△":
                dateSummary[date].triangle++;
                break;
            case "×":
                dateSummary[date].cross++;
                break;
        }

        //自分の回答を保存
        if (data.userId === currentUser) {
            dateSummary[date].myStatus = data.status;
        }

    });

    //カレンダーへ反映
    Object.keys(dateSummary).forEach(date => {

        const dayCell = document.querySelector(
            `[data-date="${date}"]`
        );

        if (!dayCell) return;

        const statusDiv =
            dayCell.querySelector(".day-status");

        const s = dateSummary[date];

        //全部0なら何も表示しない
        if (
            s.circle === 0 &&
            s.triangle === 0 &&
            s.cross === 0
        ) {
            statusDiv.innerHTML = "";
            return;
        }

        let html = "";

        html += `<span class="circle">〇${s.circle}</span><br>`;
        html += `<span class="triangle">△${s.triangle}</span><br>`;
        html += `<span class="cross">×${s.cross}</span>`;

        statusDiv.innerHTML = html;

        let targetClass = "";

        switch (s.myStatus) {
            case "○":
                targetClass = ".circle";
                break;
            case "△":
                targetClass = ".triangle";
                break;
            case "×":
                targetClass = ".cross";
                break;
        }

        if (targetClass) {

            const target =
                statusDiv.querySelector(targetClass);

            if (target) {
                target.classList.add("my-status");
            }
        }
    });
}

async function loadUsers() {

    const select =
        document.getElementById(
            "userSelect"
        );

    select.innerHTML = "";

    const q = query(
        collection(db, "users"),
        where("active", "==", true)
    );

    const snapshot = await getDocs(q);

    const users = [];

    snapshot.forEach(docSnap => {

        users.push({
            id: docSnap.id,
            ...docSnap.data()
        });

    });

    users.sort(
        (a, b) =>
            a.sortOrder - b.sortOrder
    );

    users.forEach(user => {

        const option =
            document.createElement(
                "option"
            );

        option.value =
            user.id;

        option.textContent =
            user.displayName;

        select.appendChild(
            option
        );

    });

}

async function loadLocations() {

    const select =
        document.getElementById(
            "location"
        );

    // 初期選択肢を設定
    select.innerHTML =
        '<option value="">-</option>';

    const q = query(
        collection(db, "locations"),
        where("active", "==", true)
    );

    const snapshot = await getDocs(q);

    const locations = [];

    snapshot.forEach(docSnap => {

        locations.push({
            id: docSnap.id,
            ...docSnap.data()
        });

    });

    locations.sort(
        (a, b) =>
            a.sortOrder - b.sortOrder
    );

    locations.forEach(location => {

        const option =
            document.createElement(
                "option"
            );

        option.value =
            location.displayName;

        option.textContent =
            location.displayName;

        select.appendChild(
            option
        );

    });

}

function getUserDisplayName(userId) {

    const option =
        userSelect.selectedOptions[0];

    return option
        ? option.textContent
        : userId;

}