
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// ========================================
// 1. 環境変数の取得
// ========================================

const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
const attendancePageUrl = process.env.ATTENDANCE_PAGE_URL;

// 接続するFirebase環境を指定
// development：開発用
// production：本番用

const firebaseEnv = process.env.FIREBASE_ENV || "development";

let serviceAccountJson;
let expectedProjectId;

if (firebaseEnv === "development") {
    serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
    expectedProjectId = "gyotoku-zantou-dev";

} else if (firebaseEnv === "production") {
    serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_PROD;
    expectedProjectId = "gyotoku-zantou";

} else {
    throw new Error(
        `Firebase環境の指定が不正です: ${firebaseEnv}`
    );
}

if (!webhookUrl) {
    throw new Error("DISCORD_WEBHOOK_URL が設定されていません");
}

if (!serviceAccountJson) {
    throw new Error(
        `${firebaseEnv}用のFirebase認証情報が設定されていません`
    );
}

// ========================================
// 2. Firebase初期化
// ========================================

const serviceAccount = JSON.parse(serviceAccountJson);

// 接続先プロジェクトの取り違えを防止
if (serviceAccount.project_id !== expectedProjectId) {
    throw new Error(
        `Firebaseプロジェクトが一致しません。` +
        `指定環境: ${firebaseEnv} / ` +
        `期待値: ${expectedProjectId} / ` +
        `実際: ${serviceAccount.project_id}`
    );
}

const app = getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert(serviceAccount)
    });

const db = getFirestore(app);

// ========================================
// 3. 日本時間の日付を取得
// ========================================

function getJstDate() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tokyo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = {};

    for (const part of parts) {
        values[part.type] = part.value;
    }

    return `${values.year}-${values.month}-${values.day}`;
}

// 日付に日数を加算する
function addDays(dateString, days) {
    const date = new Date(`${dateString}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

// ========================================
// 4. 集計期間を決定
// ========================================

// 通常は日本時間の今日を基準にする。
// テスト時は NOTIFY_DATE で日付を指定できる。

const notifyDate = process.env.NOTIFY_DATE || getJstDate();

if (!/^\d{4}-\d{2}-\d{2}$/.test(notifyDate)) {
    throw new Error("NOTIFY_DATE の形式が正しくありません");
}

const startDate = addDays(notifyDate, 1);
const endDate = addDays(notifyDate, 7);

console.log("通知基準日:", notifyDate);
console.log("集計期間:", startDate, "～", endDate);

// ========================================
// 5. 集計用データを準備
// ========================================

const dailySummary = {};

for (let i = 0; i < 7; i++) {
    const date = addDays(startDate, i);

    dailySummary[date] = {
        circle: 0,
        triangle: 0,
        cross: 0
    };
}

// ========================================
// 6. Firestoreから出欠データを取得
// ========================================

const snapshot = await db
    .collection("attendance")
    .where("date", ">=", startDate)
    .where("date", "<=", endDate)
    .get();

console.log("取得した出欠データ:", snapshot.size, "件");

// ========================================
// 7. 日ごとに集計
// ========================================

for (const document of snapshot.docs) {
    const data = document.data();

    const date = data.date;
    const status = data.status;

    if (!dailySummary[date]) {
        continue;
    }

    switch (status) {
        case "○":
            dailySummary[date].circle++;
            break;

        case "△":
            dailySummary[date].triangle++;
            break;

        case "×":
            dailySummary[date].cross++;
            break;
    }
}

// ========================================
// 8. 通知対象日を判定
// ========================================

const targetDays = [];

for (const [date, summary] of Object.entries(dailySummary)) {

    const dayOfWeek = new Date(
        `${date}T00:00:00Z`
    ).getUTCDay();

    const isWeekend =
        dayOfWeek === 0 || dayOfWeek === 6;

    const hasParticipation =
        summary.circle > 0 || summary.triangle > 0;

    // 土日は必ず対象
    // 平日は○または△が1人以上いる場合のみ対象

    if (isWeekend || hasParticipation) {
        targetDays.push({
            date,
            summary,
            dayOfWeek
        });
    }
}

// ========================================
// 9. Discordメッセージを作成
// ========================================

const weekdays = [
    "日", "月", "火", "水", "木", "金", "土"
];

const lines = [];

lines.push("**今週・来週の出欠状況**");
lines.push("");

for (const item of targetDays) {
    const { date, summary, dayOfWeek } = item;

    const [, month, day] = date.split("-");

    lines.push(
        `${Number(month)}月${Number(day)}日（${weekdays[dayOfWeek]}）：` +
        `○${summary.circle}人、` +
        `△${summary.triangle}人、` +
        `×${summary.cross}人`
    );
}

lines.push("");
lines.push("まだ出欠を登録していない方は、出欠管理ページから回答してください！");

if (attendancePageUrl) {
    lines.push(attendancePageUrl);
}

const message = lines.join("\n");

console.log("Discord送信メッセージ:");
console.log(message);

// ========================================
// 10. Discordへ通知
// ========================================

const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({
        content: message
    })
});

if (!response.ok) {
    const errorText = await response.text();

    throw new Error(
        `Discord通知に失敗しました: ${response.status} ${errorText}`
    );
}

console.log("Discord通知が正常に送信されました！");
