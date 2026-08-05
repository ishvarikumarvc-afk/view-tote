(async function createFullyAutomatedWarehouseUI() {
    // 1. Dynamic Web App URL Generator (Session/Local Storage ya Default Override)
    const GOOGLE_SHEET_WEB_APP_URL = localStorage.getItem('CUSTOM_SHEET_WEB_APP_URL') || 
      sessionStorage.getItem('CUSTOM_SHEET_WEB_APP_URL') || 
      "https://script.google.com/a/macros/flipkart.com/s/AKfycbzONnP1zvycwza4PRiIV074gurSvGOjHksebCSlOC2WrFs7QAHbAZvCkf_nBOyd2UqCQA/exec";

    // 2. Existing UI Cleanup
    const existingUi = document.getElementById('flolite-box-extractor-ui');
    if (existingUi) existingUi.remove();

    // 3. Dynamic Credentials & Headers Extractor
    function getDynamicHeaders() {
        const headers = {
            "accept": "*/*",
            "content-type": "application/json",
            "x-client-id": "WH",
            "x-tenant-id": "Ekart_FK",
            "x-perf-test": "false"
        };

        // A. Dynamic CSRF / XSRF Token Extraction from Cookies
        const csrfMatch = document.cookie.match(/(?:^|;\s*)(?:csrf-token|XSRF-TOKEN|csrf_token|x-csrf-token)=([^;]*)/i);
        if (csrfMatch) {
            headers["csrf-token"] = decodeURIComponent(csrfMatch[1]);
        } else if (window.csrfToken || window.XSRF_TOKEN) {
            headers["csrf-token"] = window.csrfToken || window.XSRF_TOKEN;
        }

        // B. Dynamic Facility ID Extraction
        const urlPath = window.location.pathname;
        const facilityMatch = urlPath.match(/\/flo-lite\/([^\/]+)/);
        let extractedFacility = (facilityMatch && facilityMatch[1]) ? facilityMatch[1] : null;

        if (!extractedFacility) {
            extractedFacility = localStorage.getItem('facility_id') || 
                                localStorage.getItem('facilityId') || 
                                sessionStorage.getItem('facility_id') || 
                                sessionStorage.getItem('facilityId') || 
                                (window.envConfig && window.envConfig.facilityId) || "";
        }
        headers["x-facility-id"] = extractedFacility;

        // C. Dynamic User ID Extraction (No Hardcoded Fallbacks)
        let extractedUserId = localStorage.getItem('user_id') || 
                              localStorage.getItem('userId') || 
                              sessionStorage.getItem('user_id') || 
                              sessionStorage.getItem('userId');

        if (!extractedUserId) {
            const userCookieMatch = document.cookie.match(/(?:^|;\s*)(?:user_id|userId|user_name|username)=([^;]*)/i);
            if (userCookieMatch) extractedUserId = decodeURIComponent(userCookieMatch[1]);
        }

        if (!extractedUserId && window.currentUser) {
            extractedUserId = window.currentUser.id || window.currentUser.username || "";
        }

        headers["x-user-id"] = extractedUserId || "";

        return headers;
    }

    // 4. UI Styles
    const styles = `
        #flolite-box-extractor-ui {
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            background: #f4f6f9; z-index: 9999999;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            display: flex; flex-direction: column; overflow: hidden;
        }
        #flb-header {
            background: linear-gradient(135deg, #0d47a1 0%, #1976d2 45%, #d32f2f 100%);
            color: white; padding: 18px 24px; font-weight: 700; font-size: 22px;
            display: flex; justify-content: space-between; align-items: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        #flb-close { cursor: pointer; font-size: 28px; }
        #flb-container { padding: 24px; overflow-y: auto; flex-grow: 1; max-width: 1400px; margin: 0 auto; width: 100%; box-sizing: border-box; }
        .flb-input-group { background: white; padding: 16px; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); margin-bottom: 20px; }
        #flb-box-id-input { width: 100%; padding: 14px 16px; border: 2px solid #1976d2; border-radius: 8px; font-size: 18px; font-weight: 600; box-sizing: border-box; }
        #flb-status-bar { padding: 12px 18px; border-radius: 8px; font-weight: 600; margin-bottom: 20px; font-size: 15px; display: none; }
        .status-loading { background: #e3f2fd; color: #0d47a1; border: 1px solid #90caf9; }
        .status-success { background: #e8f5e9; color: #1b5e20; border: 1px solid #a5d6a7; }
        .status-error { background: #ffebee; color: #c62828; border: 1px solid #ef9a9a; }
        #flb-results { display: none; }
        #flb-meta { background: white; padding: 16px; border-radius: 10px; margin-bottom: 20px; font-size: 15px; display: flex; gap: 30px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); align-items: center; }
        .total-qty-badge { background: #2e7d32; color: white; padding: 4px 12px; border-radius: 6px; font-weight: bold; }
        #flb-images-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 16px; }
        .flb-image-card { border: 1px solid #e0e0e0; border-radius: 10px; padding: 12px; text-align: center; background: white; display: flex; flex-direction: column; align-items: center; justify-content: space-between; box-shadow: 0 2px 6px rgba(0,0,0,0.04); }
        .flb-product-image { width: 100%; height: 120px; object-fit: contain; border-radius: 6px; margin-bottom: 10px; }
        .flb-image-qty { font-size: 13px; font-weight: 700; color: #333; background: #f0f0f0; border-radius: 12px; padding: 3px 12px; margin-bottom: 4px; }
        .flb-image-wid { font-size: 12px; font-weight: 700; color: #0d47a1; background: #e3f2fd; border-radius: 6px; padding: 4px 8px; word-break: break-all; width: 90%; }
    `;

    // 5. Create UI DOM
    const uiWrapper = document.createElement('div');
    uiWrapper.id = 'flolite-box-extractor-ui';
    uiWrapper.innerHTML = `
        <div id="flb-header">
            <span>View Tote/Box Seller Merge</span>
            <span id="flb-close">&times;</span>
        </div>
        <div id="flb-container">
            <div class="flb-input-group">
                <input type="text" id="flb-box-id-input" placeholder="Scan Tote / Box Barcode..." autofocus autocomplete="off">
            </div>
            
            <div id="flb-status-bar"></div>

            <div id="flb-results">
                <div id="flb-meta">
                    <div><strong>Picked By:</strong> <span id="flb-picked-by"></span></div>
                    <div><strong>Destination WH:</strong> <span id="flb-dest-wh"></span></div>
                    <div><strong>Total Qty (Sum):</strong> <span id="flb-total-qty-sum" class="total-qty-badge">0</span></div>
                    <div><strong>Local Storage Logs:</strong> <span id="flb-storage-count">0</span> Saved</div>
                </div>
                <div id="flb-images-grid"></div>
            </div>
        </div>
    `;
    document.body.appendChild(uiWrapper);

    const styleSheet = document.createElement("style");
    styleSheet.innerText = styles;
    document.head.appendChild(styleSheet);

    const inputField = document.getElementById('flb-box-id-input');
    const closeBtn = document.getElementById('flb-close');
    const statusBar = document.getElementById('flb-status-bar');
    const resultsDiv = document.getElementById('flb-results');
    const imageGrid = document.getElementById('flb-images-grid');

    closeBtn.addEventListener('click', () => uiWrapper.remove());

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#flb-box-id-input')) inputField.focus();
    });

    let scanTimeout = null;
    inputField.addEventListener('input', () => {
        clearTimeout(scanTimeout);
        scanTimeout = setTimeout(() => {
            const boxId = inputField.value.trim();
            if (boxId.length >= 4) processScan(boxId);
        }, 300);
    });

    inputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            clearTimeout(scanTimeout);
            const boxId = inputField.value.trim();
            if (boxId) processScan(boxId);
        }
    });

    function showStatus(text, type) {
        statusBar.className = `status-${type}`;
        statusBar.innerText = text;
        statusBar.style.display = 'block';
    }

    // 6. Automatic Scanner Handler
    async function processScan(boxId) {
        showStatus(`⚡ Fetching data for: ${boxId}...`, 'loading');
        inputField.value = '';

        const origin = window.location.origin;
        const apiUrl = `${origin}/flo-lite-routes-api/psd-controller-routes/api/v1/container/${encodeURIComponent(boxId)}/details?use_case_context=VIEW_BOX_PAGE`;

        try {
            const dynamicHeaders = getDynamicHeaders();
            const response = await fetch(apiUrl, {
                method: "GET",
                headers: dynamicHeaders,
                mode: "cors",
                credentials: "include"
            });

            if (!response.ok) throw new Error(`API Status ${response.status}`);

            const data = await response.json();
            const pickedBy = data.picked_by || "N/A";
            const destWh = data.destination_warehouse_id || "N/A";
            const items = data.items || [];

            const wids = items.map(i => i.wid).join(", ");
            const fsns = items.map(i => i.fsn).join(", ");
            const quantities = items.map(i => i.quantity).join(", ");
            const totalQtySum = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

            const recordPayload = { boxId, pickedBy, destWh, wids, fsns, quantities, totalQtySum };

            // LocalStorage Protection
            saveToLocalStorage(recordPayload);

            // Render UI
            renderUI(pickedBy, destWh, totalQtySum, items);

            // Sync to Sheet
            showStatus(`💾 Saved Locally. Syncing to Google Sheet...`, 'loading');
            await syncToGoogleSheet(recordPayload);

            showStatus(`✅ SUCCESS: ${boxId} Extracted (Total Qty: ${totalQtySum}) & Saved to Google Sheet!`, 'success');

        } catch (err) {
            console.error(err);
            showStatus(`❌ ERROR on ${boxId}: ${err.message}`, 'error');
        } finally {
            inputField.focus();
        }
    }

    function saveToLocalStorage(record) {
        let history = JSON.parse(localStorage.getItem('FLOLITE_SCAN_LOGS') || "[]");
        history.push(record);
        localStorage.setItem('FLOLITE_SCAN_LOGS', JSON.stringify(history));
        document.getElementById('flb-storage-count').innerText = history.length;
    }

    // 7. Dynamic Sync to Google Sheet
    async function syncToGoogleSheet(payload) {
        if (!GOOGLE_SHEET_WEB_APP_URL) return;

        const queryParams = new URLSearchParams({
            boxId: payload.boxId,
            pickedBy: payload.pickedBy,
            destWh: payload.destWh,
            wids: payload.wids,
            fsns: payload.fsns,
            quantities: payload.quantities,
            totalQty: payload.totalQtySum
        }).toString();

        const syncUrl = `${GOOGLE_SHEET_WEB_APP_URL}?${queryParams}`;

        try {
            const img = new Image();
            img.src = syncUrl;
        } catch (e) {
            console.error("Sheet sync failed:", e);
        }
    }

    function renderUI(pickedBy, destWh, totalQtySum, items) {
        document.getElementById('flb-picked-by').innerText = pickedBy;
        document.getElementById('flb-dest-wh').innerText = destWh;
        document.getElementById('flb-total-qty-sum').innerText = totalQtySum;
        imageGrid.innerHTML = '';

        if (items.length > 0) {
            items.forEach(item => {
                const imgUrl = item.image_url || 'https://via.placeholder.com/120?text=No+Image';
                const card = document.createElement('div');
                card.className = 'flb-image-card';
                card.innerHTML = `
                    <img src="${imgUrl}" class="flb-product-image" alt="${item.fsn || 'item'}">
                    <div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                        <span class="flb-image-qty">Qty: ${item.quantity}</span>
                        <span class="flb-image-wid">WID: ${item.wid || 'N/A'}</span>
                    </div>
                `;
                imageGrid.appendChild(card);
            });
        }
        resultsDiv.style.display = 'block';
    }
})();
