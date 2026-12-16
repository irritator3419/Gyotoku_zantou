
import { initializeApp }
    from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";

import {
    getFirestore,
    collection,
    getDocs,
    query,
    where,
    doc,
    runTransaction,
    writeBatch
}
    from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);


// ==================================
// 管理対象
// ==================================

let currentCollection = "users";

// 編集モード管理
let isEditMode = false;

// 編集前のマスタ一覧を保持
let originalRecords = [];

// 画面上で編集中のマスタ一覧
let editingRecords = [];

const configs = {
    users: {
        title: "利用者",
        collection: "users",
        nameField: "displayName",
        nameLabel: "利用者名"
    },

    locations: {
        title: "候補地",
        collection: "locations",
        nameField: "displayName",
        nameLabel: "候補地名"
    }
};


// ==================================
// HTML要素
// ==================================

const usersTab =
    document.getElementById("usersTab");

const locationsTab =
    document.getElementById("locationsTab");

const sectionTitle =
    document.getElementById("sectionTitle");

const addTitle =
    document.getElementById("addTitle");

const nameHeader =
    document.getElementById("nameHeader");

const nameLabel =
    document.getElementById("nameLabel");

const masterList =
    document.getElementById("masterList");

const editButton =
    document.getElementById("editButton");

const cancelButton =
    document.getElementById("cancelButton");

const saveButton =
    document.getElementById("saveButton");

const loadingMessage =
    document.getElementById("loadingMessage");

const errorMessage =
    document.getElementById("errorMessage");

const resultMessage =
    document.getElementById("resultMessage");

const addForm =
    document.getElementById("addForm");

const displayNameInput =
    document.getElementById("displayName");

const addButton =
    document.getElementById("addButton");


// ==================================
// マスタ一覧取得
// ==================================

async function loadMasterList() {

    loadingMessage.textContent = "読み込み中...";
    loadingMessage.style.display = "block";

    errorMessage.textContent = "";
    masterList.innerHTML = "";

    try {

        const config = configs[currentCollection];

        const q = query(
            collection(db, config.collection),
            where("active", "==", true)
        );

        const snapshot = await getDocs(q);

        const records = [];

        snapshot.forEach(docSnap => {

            records.push({
                id: docSnap.id,
                ...docSnap.data()
            });

        });

        records.sort((a, b) => {

            return a.sortOrder - b.sortOrder;

        });

        // 編集前と編集中のデータを保持
        originalRecords = records.map(record => ({
            ...record
        }));

        editingRecords = records.map(record => ({
            ...record
        }));

        // 一覧を表示
        renderMasterList();

    } catch (error) {

        console.error(error);

        errorMessage.textContent =
            "マスタの読み込みに失敗しました。";

    } finally {

        loadingMessage.style.display = "none";

    }

}

// ==================================
// マスタ一覧表示
// ==================================

function renderMasterList() {

    masterList.innerHTML = "";

    if (editingRecords.length === 0) {

        const tr = document.createElement("tr");
        const td = document.createElement("td");

        td.colSpan = 2;
        td.textContent = "登録データがありません";
        td.className = "empty-message";

        tr.appendChild(td);
        masterList.appendChild(tr);

        return;
    }

    editingRecords.forEach((record, index) => {

        const tr = document.createElement("tr");

        // 順序
        const orderTd =
            document.createElement("td");

        if (isEditMode) {

            const upButton =
                document.createElement("button");

            upButton.textContent = "↑";
            upButton.type = "button";
            upButton.disabled = index === 0;

            upButton.addEventListener("click", () => {
                moveRecord(index, -1);
            });

            const downButton =
                document.createElement("button");

            downButton.textContent = "↓";
            downButton.type = "button";
            downButton.disabled =
                index === editingRecords.length - 1;

            downButton.addEventListener("click", () => {
                moveRecord(index, 1);
            });

            orderTd.appendChild(upButton);
            orderTd.appendChild(downButton);

        } else {

            orderTd.textContent =
                record.sortOrder ?? "-";

        }

        // 名称
        const nameTd =
            document.createElement("td");

        if (isEditMode) {

            const input =
                document.createElement("input");

            input.type = "text";
            input.value = record.displayName ?? "";
            input.maxLength = 50;

            input.addEventListener("input", () => {
                editingRecords[index].displayName =
                    input.value;
            });

            nameTd.appendChild(input);

        } else {

            nameTd.textContent =
                record.displayName ?? "";

        }

        tr.appendChild(orderTd);
        tr.appendChild(nameTd);

        masterList.appendChild(tr);

    });

}

// ==================================
// 画面上の並び順変更
// ==================================

function moveRecord(index, direction) {

    const targetIndex = index + direction;

    // 移動先が存在しない場合は終了
    if (
        targetIndex < 0 ||
        targetIndex >= editingRecords.length
    ) {
        return;
    }

    // 2つのレコードを入れ替える
    const temp = editingRecords[index];

    editingRecords[index] =
        editingRecords[targetIndex];

    editingRecords[targetIndex] = temp;

    // 一覧を再表示
    renderMasterList();

}

// ==================================
// 編集モード切り替え
// ==================================

function setEditMode(enabled) {

    isEditMode = enabled;

    editButton.hidden = enabled;
    cancelButton.hidden = !enabled;
    saveButton.hidden = !enabled;

    renderMasterList();

}


// 編集ボタン
editButton.addEventListener("click", () => {

    setEditMode(true);

});


// キャンセルボタン
cancelButton.addEventListener("click", () => {

    // 編集前のデータに戻す
    editingRecords = originalRecords.map(record => ({
        ...record
    }));

    setEditMode(false);

});

// ==================================
// マスタ編集内容の保存
// ==================================

async function saveMasterList() {

    try {

        // 名称の入力チェック
        const names = editingRecords.map(record => {
            return record.displayName.trim();
        });

        if (names.some(name => !name)) {
            throw new Error("名称が未入力のレコードがあります。");
        }

        // 名称の重複チェック
        if (new Set(names).size !== names.length) {
            throw new Error("同じ名称のデータが複数あります。");
        }

        // 変更があるレコードだけを抽出
        const batch = writeBatch(db);
        let updateCount = 0;

        editingRecords.forEach((record, index) => {

            // 編集前の同じ位置のsortOrderを割り当てる
            const newSortOrder = originalRecords[index].sortOrder;

            const oldRecord = originalRecords.find(item => {
                return item.id === record.id;
            });

            const newName = record.displayName.trim();

            const nameChanged =
                newName !== oldRecord.displayName;

            const orderChanged =
                newSortOrder !== oldRecord.sortOrder;

            if (!nameChanged && !orderChanged) {
                return;
            }

            const ref = doc(
                db,
                configs[currentCollection].collection,
                record.id
            );

            const updateData = {};

            if (nameChanged) {
                updateData.displayName = newName;
            }

            if (orderChanged) {
                updateData.sortOrder = newSortOrder;
            }

            batch.update(ref, updateData);
            updateCount++;

        });

        // 変更がない場合は書き込みを行わない
        if (updateCount === 0) {

            resultMessage.textContent = "変更はありません。";
            setEditMode(false);
            return;

        }

        // 変更分をまとめて保存
        await batch.commit();

        resultMessage.textContent =
            `${updateCount}件のマスタを更新しました。`;

        setEditMode(false);

        // Firestoreから最新データを再取得
        await loadMasterList();

    } catch (error) {

        console.error(error);

        resultMessage.textContent =
            error.message || "保存に失敗しました。";

    }

}


// 保存ボタン
saveButton.addEventListener("click", async () => {

    saveButton.disabled = true;

    try {
        await saveMasterList();
    } finally {
        saveButton.disabled = false;
    }

});


// ==================================
// タブ切替
// ==================================

function switchTab(collectionName) {

    currentCollection = collectionName;

    const config = configs[collectionName];

    usersTab.classList.toggle(
        "active",
        collectionName === "users"
    );

    locationsTab.classList.toggle(
        "active",
        collectionName === "locations"
    );

    sectionTitle.textContent =
        config.title + "一覧";

    addTitle.textContent =
        config.title + "を追加";

    nameHeader.textContent =
        config.nameLabel;

    nameLabel.textContent =
        config.nameLabel;

    displayNameInput.placeholder =
        config.nameLabel + "を入力";

    displayNameInput.value = "";

    resultMessage.textContent = "";

    loadMasterList();

}

usersTab.addEventListener("click", () => {

    switchTab("users");

});

locationsTab.addEventListener("click", () => {

    switchTab("locations");

});


// ==================================
// 新規追加
// ==================================


addForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const config = configs[currentCollection];
    const displayName = displayNameInput.value.trim();

    resultMessage.textContent = "";

    if (!displayName) {
        resultMessage.textContent = "名称を入力してください。";
        return;
    }

    addButton.disabled = true;

    try {

        // コレクション内の全データを取得
        const allSnapshot = await getDocs(
            collection(db, config.collection)
        );

        let maxId = 0;
        let maxSortOrder = 0;
        let duplicateName = false;

        allSnapshot.forEach(docSnap => {

            const data = docSnap.data();

            // 既存IDの最大値を確認
            if (/^\d{4}$/.test(docSnap.id)) {

                const idNumber = Number(docSnap.id);

                if (idNumber > maxId) {
                    maxId = idNumber;
                }

            }

            // 有効データのみ名称・並び順を確認
            if (data.active === true) {

                const order = Number(data.sortOrder);

                if (
                    Number.isFinite(order) &&
                    order > maxSortOrder
                ) {
                    maxSortOrder = order;
                }

                if (data.displayName === displayName) {
                    duplicateName = true;
                }

            }

        });

        if (duplicateName) {
            throw new Error(
                "同じ名称のデータが既に登録されています。"
            );
        }

        // 採番管理用ドキュメント
        const counterRef = doc(
            db,
            config.collection,
            "_system_id_counter"
        );

        await runTransaction(db, async (transaction) => {

            const counterSnap = await transaction.get(counterRef);

            const lastId = counterSnap.exists()
                ? Number(counterSnap.data().lastId) || 0
                : 0;

            // 既存IDと採番管理値の大きい方を基準にする
            const nextId = Math.max(maxId, lastId) + 1;

            if (nextId > 9999) {
                throw new Error(
                    "登録可能なIDの上限（9999）に達しています。"
                );
            }

            const newId = String(nextId).padStart(4, "0");

            const newRef = doc(
                db,
                config.collection,
                newId
            );

            // 採番管理値を更新
            transaction.set(counterRef, {
                lastId: nextId
            });

            // マスタを登録
            transaction.set(newRef, {
                displayName: displayName,
                sortOrder: maxSortOrder + 1,
                active: true
            });

        });

        resultMessage.textContent = "登録しました。";

        displayNameInput.value = "";

        await loadMasterList();

    } catch (error) {

        console.error(error);

        resultMessage.textContent =
            error.message || "登録に失敗しました。";

    } finally {

        addButton.disabled = false;

    }

});

// ==================================
// マスタ名称変更
// ==================================

async function editMasterName(record) {

    const newName = prompt(
        "新しい名称を入力してください。",
        record.displayName
    );

    if (newName === null) {
        return;
    }

    const displayName = newName.trim();

    if (!displayName) {
        alert("名称を入力してください。");
        return;
    }

    if (displayName === record.displayName) {
        return;
    }

    try {

        const config = configs[currentCollection];

        // 同じ名称がないか確認
        const q = query(
            collection(db, config.collection),
            where("active", "==", true)
        );

        const snapshot = await getDocs(q);

        const duplicate = snapshot.docs.some(docSnap => {

            return (
                docSnap.id !== record.id &&
                docSnap.data().displayName === displayName
            );

        });

        if (duplicate) {
            throw new Error(
                "同じ名称のデータが既に登録されています。"
            );
        }

        // 名称を更新
        await runTransaction(db, async (transaction) => {

            const ref = doc(
                db,
                config.collection,
                record.id
            );

            const snap = await transaction.get(ref);

            if (!snap.exists()) {
                throw new Error(
                    "対象のマスタが見つかりません。"
                );
            }

            transaction.update(ref, {
                displayName: displayName
            });

        });

        resultMessage.textContent = "名称を変更しました。";

        await loadMasterList();

    } catch (error) {

        console.error(error);

        resultMessage.textContent =
            error.message || "名称変更に失敗しました。";

    }

}


// ==================================
// 初期表示
// ==================================

switchTab("users");
