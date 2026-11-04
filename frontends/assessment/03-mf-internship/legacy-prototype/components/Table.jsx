// ===================== TABLE =====================

function Table({
  columns,
  data,
  loading,
  emptyMessage = "داده‌ای وجود ندارد",
}) {
  const [sortKey, setSortKey] = React.useState(null);
  const [sortDir, setSortDir] = React.useState("asc");

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400">
        <span className="material-symbols-outlined text-4xl animate-spin">
          refresh
        </span>
      </div>
    );
  }

  const extractSortValue = function (row, col) {
    if (!row || !col) return null;
    if (typeof col.sortValue === "function")
      return col.sortValue(row[col.key], row);
    return row[col.key];
  };

  const compareValues = function (a, b) {
    if (a == null && b == null) return 0;
    if (a == null) return -1;
    if (b == null) return 1;

    if (typeof a === "number" && typeof b === "number") return a - b;

    const aStr = String(a).trim();
    const bStr = String(b).trim();
    const aNum = /^-?\d+(\.\d+)?$/.test(aStr) ? Number(aStr) : NaN;
    const bNum = /^-?\d+(\.\d+)?$/.test(bStr) ? Number(bStr) : NaN;
    if (!Number.isNaN(aNum) && !Number.isNaN(bNum)) return aNum - bNum;

    return aStr.localeCompare(bStr, "fa", {
      numeric: true,
      sensitivity: "base",
    });
  };

  const sortedData = React.useMemo(
    function () {
      if (!Array.isArray(data) || !sortKey) return data || [];
      const targetCol = columns.find(function (c) {
        return c.key === sortKey;
      });
      if (!targetCol) return data || [];
      const factor = sortDir === "asc" ? 1 : -1;
      return (data || []).slice().sort(function (rowA, rowB) {
        const a = extractSortValue(rowA, targetCol);
        const b = extractSortValue(rowB, targetCol);
        return compareValues(a, b) * factor;
      });
    },
    [data, columns, sortKey, sortDir],
  );

  const handleSort = function (col) {
    if (!col || col.sortable === false) return;
    if (sortKey === col.key) {
      setSortDir(function (d) {
        return d === "asc" ? "desc" : "asc";
      });
      return;
    }
    setSortKey(col.key);
    setSortDir("asc");
  };

  const formatDefaultCell = function (value) {
    if (value == null || value === "") return "—";
    if (typeof Formatters !== "undefined" && Formatters.displayValue) {
      return Formatters.displayValue(value);
    }
    return value;
  };

  const renderCell = function (row, col) {
    if (col.render) return col.render(row[col.key], row);
    return formatDefaultCell(row[col.key]);
  };

  if (!sortedData || sortedData.length === 0) {
    return (
      <div className="py-10 text-center text-slate-400">
        <div className="flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-4xl text-slate-300">
            inbox
          </span>
          <span className="text-sm font-medium">{emptyMessage}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map(function (col, idx) {
                const isSorted = sortKey === col.key;
                const icon = !isSorted
                  ? "unfold_more"
                  : sortDir === "asc"
                    ? "north"
                    : "south";
                const sortable = col.sortable !== false;
                return (
                  <th key={col.key + "_" + idx}>
                    <button
                      type="button"
                      onClick={function () {
                        handleSort(col);
                      }}
                      className={`data-table-sort-btn focus-ring inline-flex items-center gap-1 ${sortable ? "cursor-pointer" : "cursor-default opacity-80"}`}
                      disabled={!sortable}
                    >
                      <span>{col.label}</span>
                      {sortable && (
                        <span
                          className={`material-symbols-outlined text-base leading-none ${isSorted ? "text-blue-600" : "text-slate-400"}`}
                        >
                          {icon}
                        </span>
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedData.map(function (row, i) {
              var displayRow = Object.assign({}, row, { __rowIndex: i + 1 });
              return (
                <tr key={row.id || i}>
                  {columns.map(function (col, idx) {
                    return (
                      <td key={col.key + "_" + idx}>{renderCell(displayRow, col)}</td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-mobile-card">
        {sortedData.map(function (row, i) {
          var displayRow = Object.assign({}, row, { __rowIndex: i + 1 });
          return (
            <div key={(row.id || i) + "_mobile"} className="table-mobile-row">
              {columns.map(function (col, idx) {
                return (
                  <div
                    key={col.key + "_mobile_" + idx}
                    className="mb-2.5 last:mb-0"
                  >
                    <div className="table-mobile-label">{col.label}</div>
                    <div className="table-mobile-value">
                      {renderCell(displayRow, col)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
