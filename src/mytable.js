// MyTable - your library. Empty on purpose: everything here is yours to write.
//
// Target: window.MyTable, constructed as `new MyTable("#el", config)` with the
// same config object the Tabulator pane on each lesson page receives.

class MyTable {
    constructor(selector, config) {
        this.container = this._getContainer(selector);
        if (!this.container) {
            throw new Error(`MyTable: Container not found(${String(selector)})`);
        }

        this.config = config;
        this.columns = config.columns || [];
        this.data = config.data || [];
        this.sortedData = [...this.data];

        this._listeners = new Map();
        this._selected = [];
        this.selectable = config.selectableRows;
        this.indexField = config.index || "id";

        this.sortField = null;
        this.sortDir = null;
        this.filters = new Map();

        this.tbody = null;
        this.scroll = null;

        this.table = null;
        this.header = null;
        this.cornerCell = null;

        this.pageSize = config.paginationSize || 10;
        this.page = 1;
        this.paginationCounter = config.paginationCounter || 'rows';
        
        this.footer = null;
        this.counterEl = null;
        this.pagerEl = null;

        this.rowHeight = config.rowHeight || 30;
        this.buffer = 10;
        this._firstRendered = -1;
        this.viewport = null;
        this.spacer = null;

        this.paginated = !!config.pagination;
        this.virtual = config.renderVertical === 'virtual' && !this.paginated;

        this._applyInitialSort(config.initialSort);
        this._render();
        this._updateArrows();

        this._onResize = () => this._updateHeaderWidth();
        window.addEventListener('resize', this._onResize);

        this._resizeObserver = new ResizeObserver(() => this._updateHeaderWidth());
        this._resizeObserver.observe(this.container);
    }

    destroy() {
        window.removeEventListener('resize', this._onResize);
        this._resizeObserver?.disconnect();
        this.container.innerHTML = '';
    }

    _getContainer(selector) {
        if (typeof selector === 'string') {
            return document.querySelector(selector) || document.getElementById(selector);
        }
        if (selector instanceof Element) return selector;
        if (Array.isArray(selector) && selector.length) return selector[0];
        return null;
    }

    _render() {
        this.container.innerHTML = '';

        this.table = this._createElement('div', 'my-table');
        const container = this._createElement('div', 'container');
        this.scroll = this._createElement('div', 'table-scroll-wrapper');

        this.header = this._createHeader();

        this.cornerCell = this._createCornerCell();
        this.cornerCell.style.display = 'none';

        const headerRow = this._createElement('div', 'header-row-wrapper');
        headerRow.style.cssText = `
            display: flex;
            align-items: stretch;
            width: 100%;
            flex-shrink: 0;
        `;
        headerRow.appendChild(this.header);
        headerRow.appendChild(this.cornerCell);

        this.table.appendChild(headerRow);

        this.scroll.appendChild(this._createBody());
        container.appendChild(this.scroll);
        this.table.appendChild(container);
        this.container.appendChild(this.table);

        if (this.config.height) {
            this.table.style.height = this.config.height;
        }

        requestAnimationFrame(() => {
            this._updateHeaderWidth();
        });

        if (this.paginated) {
            this.footer = this._createFooter();
            this.table.appendChild(this.footer);
        }
    }

    _createHeader() {
        const header = this._createElement('div', 'header-row');
        header.style.cssText = `
            display: flex;
            width: 100%;
            flex: 1 1 0;
            min-width: 0;
        `;

        this.columns.forEach((col) => {
            const th = this._createElement('div', 'header-cell');

            const label = this._createElement('div', 'header-label');
            label.style.cssText = `
                display: flex;
                justify-content: space-between;
                align-items: center;
                width: 100%;
                min-width: 0
            `;
            label.appendChild(this._createTextSpan(col.title || ''));

            if (col.headerSort !== false) {
                th.dataset.field = col.field;
                label.style.cursor = 'pointer';
                label.appendChild(this._createArrow());
                label.addEventListener('click', () => this._handleSort(col.field));
            } else {
                label.style.cursor = 'default';
                label.style.opacity = '0.7';
            }
            th.appendChild(label);

            if (col.headerFilter) {
                const input = this._buildHeaderFilter(col);
                th.appendChild(input);
            }

            this._applyColumnSize(th, col);
            header.appendChild(th);
        });

        return header;
    }

    _createBody() {
        const tbody = this._createElement('div', 'tbody');
        this.tbody = tbody;

        if (this.virtual) {
            this.spacer = this._createElement('div', 'table-spacer');
            this.spacer.style.position = 'relative';

            this.viewport = this._createElement('div', 'table-viewport');
            this.viewport.style.position = 'absolute';
            this.viewport.style.top = '0';
            this.viewport.style.left = '0';
            this.viewport.style.right = '0';

            this.spacer.appendChild(this.viewport);
            tbody.appendChild(this.spacer);

            this.scroll.addEventListener('scroll', () => this._onScroll());
        }

        this._updateSpacerHeight();
        this._renderRows();
        return tbody;
    }

    _renderRows() {
        const total = this.sortedData.length;

        let start, end;

        if (this.virtual) {
            const scrollTop = this.scroll.scrollTop;
            const vh = this.scroll.clientHeight || 400;

            const firstVisible = Math.floor(scrollTop / this.rowHeight);
            const visibleCount = Math.ceil(vh / this.rowHeight);

            start = Math.max (0, firstVisible - this.buffer);
            end = Math.min(total, firstVisible + visibleCount + this.buffer);

            this.viewport.style.transform = `translateY(${start * this.rowHeight}px)`;
            this.viewport.style.height = ((end - start) * this.rowHeight) + 'px';
            this.viewport.innerHTML = '';
        } else if (this.paginated) {
            start = (this.page - 1) * this.pageSize;
            end = Math.min(total, start + this.pageSize);
        } else {
            start = 0;
            end = total;
        }

        const fragment = document.createDocumentFragment();

        for (let i = start; i < end; i++) {
            fragment.appendChild(this._buildRow(this.sortedData[i]));
        }

        if (this.virtual) {
            this.viewport.appendChild(fragment);
        } else {
            this.tbody.innerHTML = '';
            this.tbody.appendChild(fragment);
        }

        this._firstRendered = start;
    }

    _buildRow(row) {
        const tr = this._createElement('div', 'table-row');
        tr._rowData = row;

        if (this.virtual) {
            tr.style.height = this.rowHeight + 'px';
            tr.style.boxSizing = 'border-box';
        }

        tr.addEventListener('click', (e) => {
            if (e.target.closest('.cell-editor')) return;
            this._emit('rowClick', row, e);
            if (this.selectable) this._toggleRow(row, tr);
        });

        this.columns.forEach((col) => {
            const td = this._createElement('div', 'table-cell');
            const inner = this._createElement('div', 'cell-inner');
            const value = row[col.field] ?? '';

            if (col.formatter) {
                this._applyFormatter(inner, col, value, row);
            } else {
                inner.textContent = value;
            }

            this._applyColumnSize(td, col);
            if (col.hozAlign) {
                td.style.textAlign = col.hozAlign;
                if (col.hozAlign === 'right') td.style.justifyContent = 'flex-end';
                else if (col.hozAlign === 'center') td.style.justifyContent = 'center';
            }

            if (col.editor) {
                td.classList.add('is-editable');
                td.addEventListener('click', () => this._beginEdit(td, col));
            }

            if (this.selectable && this._selected.includes(row)) {
                tr.classList.add('is-selected');
            }

            td.appendChild(inner);
            tr.appendChild(td);
        });

        return tr;
    }

    _renderBodyOnly() {
        if (this.virtual) {
            this._updateSpacerHeight();
            this._renderRows();
        } else {
            this.tbody.innerHTML = '';
            this._renderRows();
        }
        this._renderFooter();
    }

    _updateHeaderWidth() {
        if (!this.scroll || !this.header || !this.cornerCell) return;

        requestAnimationFrame(() => {
            const hasScrollbar = this.scroll.scrollHeight > this.scroll.clientHeight;

            if (hasScrollbar) {
                const bodyWidth = this.scroll.clientWidth;
                const scrollbarWidth = this.scroll.offsetWidth - bodyWidth;

                this.header.style.flex = `0 0 ${bodyWidth}px`;
                this.header.style.width = `${bodyWidth}px`;
                this.header.style.borderRight = 'none';

                this.cornerCell.style.display = 'block';
                this.cornerCell.style.flex = `0 0 ${scrollbarWidth}px`;
                this.cornerCell.style.width = `${scrollbarWidth}px`;
                this.cornerCell.style.height = this.header.offsetHeight + 'px';

                this.scroll.classList.add('has-scrollbar');
            } else {
                this.cornerCell.style.display = 'none';
                this.header.style.flex = '1 1 0';
                this.header.style.width = '100%';
                this.header.style.borderRight = 'none';

                this.scroll.classList.remove('has-scrollbar');
            }
        });
    }

    _createCornerCell() {
        const corner = this._createElement('div', 'corner-cell');
        return corner;
    }

    _applyFormatter(td, col, value, row) {
        const params = col.formatterParams || {};

        switch (col.formatter) {
            case 'money':
                td.textContent = (params.symbol || '$') + Number(value).toLocaleString();
                break;

            case 'star': {
                const stars = params.stars || 5;
                const rating = Math.round(value);
                const filled = Math.min(rating, stars);
                const empty = stars - filled;
                td.innerHTML =
                    '<svg width="14" height="14" viewBox="0 0 512 512" xml:space="preserve" style="padding: 0px 1px;"><polygon fill="#FFEA00" stroke="#C1AB60" stroke-width="37.6152" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" points="259.216,29.942 330.27,173.919 489.16,197.007 374.185,309.08 401.33,467.31 259.216,392.612 117.104,467.31 144.25,309.08 29.274,197.007 188.165,173.919 "></polygon></svg>'.repeat(
                        filled
                    ) +
                    '<svg width="14" height="14" viewBox="0 0 512 512" xml:space="preserve" style="padding: 0px 1px;"><polygon fill="#D2D2D2" stroke="#686868" stroke-width="37.6152" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10" points="259.216,29.942 330.27,173.919 489.16,197.007 374.185,309.08 401.33,467.31 259.216,392.612 117.104,467.31 144.25,309.08 29.274,197.007 188.165,173.919 "></polygon></svg>'.repeat(
                        empty
                    );
                break;
            }

            case 'tickCross':
                td.innerHTML = value
                    ? '<svg enable-background="new 0 0 24 24" height="14" width="14" viewBox="0 0 24 24" xml:space="preserve"><path fill="#2DC214" clip-rule="evenodd" d="M21.652,3.211c-0.293-0.295-0.77-0.295-1.061,0L9.41,14.34  c-0.293,0.297-0.771,0.297-1.062,0L3.449,9.351C3.304,9.203,3.114,9.13,2.923,9.129C2.73,9.128,2.534,9.201,2.387,9.351  l-2.165,1.946C0.078,11.445,0,11.63,0,11.823c0,0.194,0.078,0.397,0.223,0.544l4.94,5.184c0.292,0.296,0.771,0.776,1.062,1.07  l2.124,2.141c0.292,0.293,0.769,0.293,1.062,0l14.366-14.34c0.293-0.294,0.293-0.777,0-1.071L21.652,3.211z" fill-rule="evenodd"></path></svg>'
                    : '<svg enable-background="new 0 0 24 24" height="14" width="14" viewBox="0 0 24 24" xml:space="preserve"><path fill="#CE1515" d="M22.245,4.015c0.313,0.313,0.313,0.826,0,1.139l-6.276,6.27c-0.313,0.312-0.313,0.826,0,1.14l6.273,6.272  c0.313,0.313,0.313,0.826,0,1.14l-2.285,2.277c-0.314,0.312-0.828,0.312-1.142,0l-6.271-6.271c-0.313-0.313-0.828-0.313-1.141,0  l-6.276,6.267c-0.313,0.313-0.828,0.313-1.141,0l-2.282-2.28c-0.313-0.313-0.313-0.826,0-1.14l6.278-6.269  c0.313-0.312,0.313-0.826,0-1.14L1.709,5.147c-0.314-0.313-0.314-0.827,0-1.14l2.284-2.278C4.308,1.417,4.821,1.417,5.135,1.73  L11.405,8c0.314,0.314,0.828,0.314,1.141,0.001l6.276-6.267c0.312-0.312,0.826-0.312,1.141,0L22.245,4.015z"></path></svg>';
                break;

            case 'progress': {
                const min = params.min || 0;
                const max = params.max || 100;
                const pct = ((value - min) / (max - min)) * 100;
                const clamped = Math.min(100, Math.max(0, pct));

                let color = '#16a34a';
                if (clamped <= 33) color = '#ef4444';
                else if (clamped <= 66) color = '#f59e0b';

                td.innerHTML = `<div style="background: ${color}; height: 20px; width: ${clamped}%;"></div>`;
                break;
            }

            default:
                if (typeof col.formatter === 'function') {
                    const cell = { getValue: () => value, getData: () => row };
                    td.textContent = col.formatter(cell);
                } else {
                    td.textContent = value;
            }
        }
    }

    _createElement(tag, className) {
        const el = document.createElement(tag);
        el.className = className;
        return el;
    }

    _createTextSpan(text) {
        const span = document.createElement('span');
        span.textContent = text;
        return span;
    }

    _createArrow() {
        const arrow = document.createElement('span');
        arrow.className = 'sort-arrow';
        arrow.textContent = '▲';
        arrow.style.fontSize = '12px';
        arrow.style.color = '#bbb';
        arrow.style.fontWeight = 'normal';
        return arrow;
    }

    _applyColumnSize(el, col) {
        if (col.width) {
            el.style.width = col.width + 'px';
            el.style.flex = '0 0 ' + col.width + 'px';
            el.style.flexShrink = '0';
        } else if (col.widthGrow) {
            el.style.flex = col.widthGrow + ' 1 0';
        } else {
            el.style.flex = '1 1 0';
        }
    }

    _applyInitialSort(initialSort) {
        if (!initialSort?.length) return;

        const sort = initialSort[0];
        const col = this.columns.find((c) => c.field === sort.column);
        if (col && col.headerSort !== false) {
            this.sortField = sort.column;
            this.sortDir = sort.dir || 'asc';
            this._applySort();
        }
    }

    _handleSort(field) {
        const col = this.columns.find((c) => c.field === field);
        if (!col || col.headerSort === false) return;

        if (this.sortField === field) {
            if (this.sortDir === 'asc') {
                this.sortDir = 'desc';
            } else if (this.sortDir === 'desc') {
                this.sortField = null;
                this.sortDir = null;
            }
        } else {
            this.sortField = field;
            this.sortDir = 'asc';
        }

        this.page = 1;
        this._refreshBody();
        this._updateArrows();
    }

    _applySort() {
        if (!this.sortField || !this.sortDir) return;

        const col = this.columns.find((c) => c.field === this.sortField);
        const sorter = col?.sorter || 'string';
        const dir = this.sortDir === 'asc' ? 1 : -1;

        this.sortedData.sort((a, b) => {
            const aVal = a[this.sortField] ?? '';
            const bVal = b[this.sortField] ?? '';
            let result = 0;

            if (typeof sorter === 'function') {
                result = sorter(aVal, bVal, a, b) || 0;
            } else if (sorter === 'number') {
                result = Number(aVal) - Number(bVal);
            } else if (sorter === 'boolean') {
                result = aVal === bVal ? 0 : aVal ? 1 : -1;
            } else {
                result = String(aVal).localeCompare(String(bVal));
            }

            return result * dir;
        });
    }

    _updateArrows() {
        const headers = this.table.querySelectorAll('.header-cell');

        headers.forEach((th) => {
            const arrow = th.querySelector('.sort-arrow');
            if (!arrow) return;

            const field = th.dataset.field;
            if (this.sortField === field) {
                arrow.textContent = this.sortDir === 'asc' ? '▲' : '▼';
                arrow.style.color = '#666';
                arrow.style.fontWeight = 'bold';
            } else {
                arrow.textContent = '▲';
                arrow.style.color = '#bbb';
                arrow.style.fontWeight = 'normal';
            }
        });
    }

    _buildHeaderFilter(col) {
        const hf = col.headerFilter;
        const params = col.headerFilterParams || {};
        const stop = (el) => {
            el.addEventListener('click', (e) => e.stopPropagation());
            el.addEventListener('mousedown', (e) => e.stopPropagation());
        };

        const input = document.createElement('input');
        input.type = hf === 'number' ? 'number' : 'text';
        input.style.cssText = `
            width: 100%;
            box-sizing: border-box;
            font: inherit;
            margin-top: 2px;
            padding: 1px 4px;
        `;
        input.style.fontWeight = 'normal';
        if (params.placeholder) input.placeholder = params.placeholder;
        stop(input);

        const fn = col.headerFilterFunc || (hf === 'number' ? '=' : 'like');
        let debounce;
        input.addEventListener('input', () => {
            clearTimeout(debounce);
            debounce = setTimeout(() => {
                const raw = input.value.trim();
                if (raw === '') this.clearFilter(col.field);
                else this.setFilter(col.field, fn, hf === 'number' ? Number(raw) : raw);
            }, 120);
        });

        if (hf === 'select') {
            const sel = document.createElement('select');
            sel.style.cssText = `
                width: 100%;
                box-sizing: border-box;
                font: inherit;
                font-weight: normal;
                margin-top: 2px;
            `;
            (params.values || []).forEach((v) => {
                const opt = document.createElement('option');
                opt.value = v;
                opt.textContent = v === '' ? '' : v;
                sel.appendChild(opt);
            });
            sel.value = '';
            stop(sel);
            sel.addEventListener('change', () => {
                const v = sel.value;
                if (v === '') this.clearFilter(col.field);
                else this.setFilter(col.field, col.headerFilterFunc || '=', v);
            });
            return sel;
        }

        if (hf === 'tickCross') {
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.style.cssText = 'margin-top:2px';
            stop(cb);

            let state = null;
            const sync = () => {
                if (state === true) {
                    cb.checked = true;
                    cb.indeterminate = false;
                } else if (state === false) {
                    cb.checked = false;
                    cb.indeterminate = false;
                } else {
                    cb.checked = false;
                    cb.indeterminate = false;
                }
            };

            cb.addEventListener('change', () => {
                if (state === null) state = true;
                else if (state === true) state = false;
                else state = null;

                sync();

                if (state === null) this.clearFilter(col.field);
                else this.setFilter(col.field, '=', state);
            });

            sync();
            return cb;
        }
        return input;
    }

    setFilter(field, func, value) {
        const col = this.columns.find((c) => c.field === field);
        if (!col) return;

        this.filters.set(field, {
            func,
            value,
            emptyCheck: col.headerFilterEmptyCheck || ((v) => v === '' || v == null),
        });
        this._refreshBody();
    }

    clearFilter(field) {
        if (field === undefined) this.filters.clear();
        else this.filters.delete(field);
        this._syncHeaderWidgets();
        this._refreshBody();
    }

    _syncHeaderWidgets() {
        this.header.querySelectorAll('input, select').forEach(el => {
            const cell = el.closest('.header-cell');
            const col  = this.columns.find(c => c.field === cell?.dataset.field);
            if (!col) return;

            const active = this.filters.has(col.field);
            if (active) return;

            if (el.tagName === 'SELECT') {
                el.value = '';
            } else if (el.type === 'checkbox') {
                el.checked = false;
                el.indeterminate = false;
            } else {
                el.value = '';
            }
        });
    }

    _refreshBody() {
        this.page = 1;
        if (this.virtual) this.scroll.scrollTop = 0;
        let data = [...this.data];

        for (const [field, f] of this.filters) {
            if (f.emptyCheck(f.value)) continue;
            data = data.filter((row) => this._matches(row[field], f.func, f.value));
        }

        this.sortedData = data;
        this._applySort();

        this._renderBodyOnly();
        this._renderFooter();
    }

    _matches(cellValue, func, filterValue) {
        if (typeof func === 'function') return func(cellValue, filterValue);

        switch (func) {
            case '=':
                return cellValue == filterValue;
            case '!=':
                return cellValue != filterValue;
            case '>':
                return Number(cellValue) > Number(filterValue);
            case '>=':
                return Number(cellValue) >= Number(filterValue);
            case '<':
                return Number(cellValue) < Number(filterValue);
            case '<=':
                return Number(cellValue) <= Number(filterValue);
            case 'in':
                return Array.isArray(filterValue) && filterValue.includes(cellValue);
            case 'like':
            default:
                return String(cellValue).toLowerCase().includes(String(filterValue).toLowerCase());
        }
    }

    _beginEdit(td, col) {
        if (!td.isConnected) return;
        if (td.querySelector('.cell-editor')) return;

        if (this._activeEdit) this._activeEdit.cancel();

        const inner = td.querySelector('.cell-inner');
        const row = td.parentElement._rowData;
        const oldValue = row[col.field];
        const prevHTML = inner.innerHTML;

        inner.innerHTML = '';
        td.classList.add('is-editing');

        const editor = this._buildEditor(col, oldValue);
        editor.classList.add('cell-editor');
        td.appendChild(editor);

        editor.focus();
        if (editor.tagName === 'SELECT') {
            requestAnimationFrame(() => editor.showPicker?.());
        } else if (editor.setSelectionRange && !['checkbox', 'radio', 'number', 'file', 'range'].includes(editor.type)) {
            const len = editor.value.length;
            editor.setSelectionRange(len, len);
        }

        let done = false;
        const finish = (commit) => {
            if (done) return;
            done = true;
            this._activeEdit = null;
            td.classList.remove('is-editing');

            const newValue = commit ? this._readEditor(editor, col) : oldValue;
            editor.remove();

            if (commit && newValue !== oldValue) {
                row[col.field] = newValue;

                const fresh = this._createElement('div', 'cell-inner');
                if (col.formatter) this._applyFormatter(fresh, col, newValue, row);
                else               fresh.textContent = newValue;
                inner.innerHTML = fresh.innerHTML;

                if (typeof this.config.cellEdited === 'function') {
                    this.config.cellEdited({ /* ... */ });
                }
            } else {
                inner.innerHTML = prevHTML;
            }
        };

        editor.addEventListener('keydown', (e) => {
            if (e.key === 'Enter')       { e.preventDefault(); finish(true);  }
            else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
        });
        editor.addEventListener('blur', () => finish(true));

        this._activeEdit = { cancel: () => finish(false) };
    }

    _buildEditor(col, currentValue) {
        if (col.editor === 'list') {
            const sel = document.createElement('select');
            (col.editorParams?.values || []).forEach((v) => {
                const opt = document.createElement('option');
                opt.value = opt.textContent = v;
                sel.appendChild(opt);
            });
            sel.value = currentValue ?? '';
            return sel;
        }

        if (col.editor === 'tickCross') {
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = !!currentValue;
            cb.addEventListener('change', () => cb.blur());
            return cb;
        }

        const input = document.createElement('input');
        input.type = col.editor === 'number' ? 'number' : 'text';
        input.value = currentValue ?? '';
        return input;
    }

    _readEditor(editor, col) {
        if (editor.tagName === 'SELECT') return editor.value;
        if (editor.type === 'checkbox') return editor.checked;
        if (editor.type === 'number') return Number(editor.value);
        return editor.value;
    }

    on(event, cb) {
        if (!this._listeners.has(event)) this._listeners.set(event, []);
        this._listeners.get(event).push(cb);
        return this;
    }

    _emit(event, ...args) {
        const cbs = this._listeners.get(event);
        if (cbs) cbs.forEach(cb => cb(...args));
    }

    _toggleRow(row, tr) {
        const i = this._selected.indexOf(row);

        if (i >= 0) {
            this._selected.splice(i, 1);
            tr.classList.remove('is-selected');
        } else {
            if (typeof this.selectable === 'number' && this._selected.length >= this.selectable) {
                const removed = this._selected.shift();
                const rtr = [...this.tbody.querySelectorAll('.table-row')].find(el => el._rowData === removed);
                rtr?.classList.remove('is-selected');
            }
            this._selected.push(row);
            tr.classList.add('is-selected');
        }

        this._emit("rowSelectionChanged", this._selected.slice(), this._selected.slice());
    }

    getSelectedData() {
        return this._selected.slice();
    }

    addRow(row, prepend) {
        if (prepend) this.data.unshift(row);
        else this.data.push(row);
        this._refreshBody();
        this._emit('dataChanged', this.data);
    }

    deleteRow(idValue) {
        const i = this.data.findIndex(r => r[this.indexField] === idValue);
        if (i < 0) return;
        const [removed] = this.data.splice(i, 1);

        const si = this._selected.indexOf(removed);
        if (si >= 0) this._selected.splice(si, 1);
        
        this._refreshBody();
        this._emit('dataChanged', this.data);
        this._emit('rowSelectionChanged', this._selected.slice(), this._selected.slice());
    }

    _createFooter() {
        const f = this._createElement('div', 'table-footer');

        this.counterEl = document.createElement('span');
        f.appendChild(this.counterEl);

        this.pagerEl = this._createElement('div', 'pager');
        this.pagerEl.style.cssText = `
            display: flex;
            gap: 4px;
        `;
        f.appendChild(this.pagerEl);

        this._renderFooter();
        return f;
    }

    _renderFooter() {
        if (!this.paginated) return;

        const total = this.sortedData.length;
        const pages = Math.max(1, Math.ceil(total / this.pageSize));

        const start = total === 0 ? 0 : (this.page - 1) * this.pageSize + 1;
        const end = Math.min(this.page * this.pageSize, total);

        if (this.paginationCounter === 'pages') {
            this.counterEl.textContent = `Showing page ${this.page} of ${pages}`;
        } else {
            this.counterEl.textContent = `Showing ${start}-${end} of ${total} rows`;
        }

        this.pagerEl.innerHTML = '';

        const btn = (label, target, disabled) => {
            const b = document.createElement('button');
            b.textContent = label;
            b.disabled = disabled;
            if (!disabled) b.addEventListener('click', () => this.setPage(target));
            this.pagerEl.appendChild(b);
        };

        btn('First', 1, this.page === 1);
        btn('Prev', this.page - 1, this.page === 1);

        const half = 2;
        let lo = Math.max(1, this.page - half);
        let hi = Math.min(pages, lo + 4);
        lo = Math.max(1, hi - 4);

        for (let n = lo; n <= hi; n++) {
            if (n < 1 || n > pages) continue;

            const b = document.createElement('button');
            b.textContent = String(n);
            if (n === this.page) b.classList.add('is-active');
            b.addEventListener('click', () => this.setPage(n));
            this.pagerEl.appendChild(b);
        }

        btn('Next', this.page + 1, this.page === pages);
        btn('Last', pages, this.page === pages);
    }

    setPage(n) {
        const total = this.sortedData.length;
        const pages = Math.max(1, Math.ceil(total / this.pageSize));
        this.page = Math.min(pages, Math.max(1, n));

        this._renderBodyOnly();
        this._renderFooter();
    }

    _onScroll() {
        if (!this.virtual) return;
        const firstVisible = Math.floor(this.scroll.scrollTop / this.rowHeight);
        if (firstVisible === this._firstRendered - this.buffer) return;
        this._renderRows();
    }

    _updateSpacerHeight() {
        if (!this.virtual) return;

        const contentHeight = this.sortedData.length * this.rowHeight;
        const viewportHeight = this.scroll.clientHeight;

        this.spacer.style.height = contentHeight > viewportHeight ? contentHeight + 'px' : 'auto';

        requestAnimationFrame(() => this._updateHeaderWidth());
    }
}

window.MyTable = MyTable;
