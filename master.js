
import { initializeApp }
from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";

import {
    getFirestore,
    collection,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    setDoc
}
from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";


// ==================================
// Firebase設定
// ==================================

const firebaseConfig = {
  apiKey: "AIzaSyCv0elm4Ua3HJDqPiTPRAr8ln0PYZZMiu4",
  authDomain: "gyotoku-zantou-dev.firebaseapp.com",
  projectId: "gyotoku-zantou-dev",
  storageBucket: "gyotoku-zantou-dev.firebasestorage.app",
  messagingSenderId: "934014496161",
  appId: "1:934014496161:web:14f0853a3e182cdd062fe0"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);


// ==================================
// 管理対象
// ==================================

let currentCollection = "users";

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

const loadingMessage =
    document.getElementById("loadingMessage");

const errorMessage =
    document.getElementById("errorMessage");

const resultMessage =
    document.getElementById("resultMessage");

const addForm =
    document.getElementById("addForm");

const documentIdInput =
    document.getElementById("documentId");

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

        if (records.length === 0) {

            const tr = document.createElement("tr");
            const td = document.createElement("td");

            td.colSpan = 3;
            td.textContent = "登録データがありません";
            td.className = "empty-message";

            tr.appendChild(td);
            masterList.appendChild(tr);

        } else {

            records.forEach(record => {

                const tr = document.createElement("tr");

                const orderTd =
                    document.createElement("td");

                orderTd.textContent =
                    record.sortOrder ?? "-";

                const nameTd =
                    document.createElement("td");

                nameTd.textContent =
                    record.displayName ?? "";

                const idTd =
                    document.createElement("td");

                idTd.textContent = record.id;

                tr.appendChild(orderTd);
                tr.appendChild(nameTd);
                tr.appendChild(idTd);

                masterList.appendChild(tr);

            });

        }

    } catch (error) {

        console.error(error);

        errorMessage.textContent =
            "マスタの読み込みに失敗しました。";

    } finally {

        loadingMessage.style.display = "none";

    }

}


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

    documentIdInput.value = "";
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

    const id = documentIdInput.value.trim();
    const displayName = displayNameInput.value.trim();

    resultMessage.textContent = "";

    if (!id || !displayName) {

        resultMessage.textContent =
            "ドキュメントIDと名称を入力してください。";

        return;

    }

    if (id.includes("/")) {

        resultMessage.textContent =
            "ドキュメントIDに / は使用できません。";

        return;

    }

    addButton.disabled = true;

    try {

        // 既存IDの確認
        const ref = doc(db, config.collection, id);

        const existing = await getDoc(ref);

        if (existing.exists()) {

            throw new Error(
                "このドキュメントIDは既に使用されています。"
            );

        }

        // 現在の有効データを取得
        const q = query(
            collection(db, config.collection),
            where("active", "==", true)
        );

        const snapshot = await getDocs(q);

        let maxSortOrder = 0;

        let duplicateName = false;

        snapshot.forEach(docSnap => {

            const data = docSnap.data();

            const order = Number(data.sortOrder);

            if (
                Number.isFinite(order) &&
                order > maxSortOrder
            ) {
                maxSortOrder = order;
            }

            if (
                data.displayName === displayName
            ) {
                duplicateName = true;
            }

        });

        if (duplicateName) {

            throw new Error(
                "同じ名称のデータが既に登録されています。"
            );

        }

        // 新規登録
        await setDoc(ref, {

            displayName: displayName,

            sortOrder: maxSortOrder + 1,

            active: true

        });

        resultMessage.textContent =
            "登録しました。";

        documentIdInput.value = "";
        displayNameInput.value = "";

        await loadMasterList();

    } catch (error) {

        console.error(error);

        resultMessage.textContent =
            error.message ||
            "登録に失敗しました。";

    } finally {

        addButton.disabled = false;

    }

});


// ==================================
// 初期表示
// ==================================

switchTab("users");
