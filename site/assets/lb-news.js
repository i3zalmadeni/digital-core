/* «يحدث في لبيد» المصغّرة داخل «إشعارات لبيد»: ما يعني المعلم فقط. قراءة من دوال lb_* ولا تكتب شيئاً. */
window.lbNews = function (sb, box, esc) {
  var tab = "next", data = {}, A = "ar-SA-u-ca-gregory-nu-latn";
  var TABS = [["next", "القادم"], ["done", "المنفَّذ"], ["grow", "النمو المهني"]];
  var KIND = { meeting: "اجتماع", program: "برنامج", task: "مهمة", deadline: "موعد", calendar: "تقويم" };
  var pub = function (b, p) { return window.APP_CONFIG.supabaseUrl + "/storage/v1/object/public/" + b + "/" + String(p).split("/").map(encodeURIComponent).join("/"); };
  var today = function () { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }); };
  var plus = function (d, n) { var x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-CA"); };
  var day = function (d) { return new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString(A, { weekday: "long", day: "numeric", month: "long" }); };
  var clock = function (e) { return e.starts_at ? new Date(e.starts_at).toLocaleTimeString(A, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }) : ""; };
  var rpc = async function (fn, a) { var r = await sb.rpc(fn, a); if (r.error) throw r.error; return r.data; };
  var LOAD = {
    next: async function () {
      var t = today(), w = await Promise.all([rpc("lb_week", { p_from: t }), rpc("lb_week", { p_from: plus(t, 7) })]);
      return w.flatMap(function (x) { return (x && x.events) || []; }).filter(function (e) { return KIND[e.kind] && e.day >= t && e.state !== "cancelled" && e.state !== "ended"; }).slice(0, 25);
    },
    done: function () { return rpc("lb_docs", { p_limit: 10 }); },
    grow: function () { return rpc("lb_growth_latest", { p_n: 10 }); }
  };
  var DRAW = {
    next: function (L) {
      var t = today(), last = "";
      return L.map(function (e) {
        var h = e.day === last ? "" : '<h3 class="nw-d">' + (e.day === t ? "اليوم" : e.day === plus(t, 1) ? "غداً" : esc(day(e.day))) + "</h3>"; last = e.day;
        var sub = [clock(e), e.team, e.place, e.owner].filter(Boolean).join(" · ");
        return h + '<div class="nw-e ' + e.kind + '"><em>' + KIND[e.kind] + "</em><div><b>" + esc(e.title) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</div></div>";
      }).join("");
    },
    done: function (L) {
      return L.map(function (x) {
        var im = (x.images || [])[0], body = [x.description, x.outputs].filter(Boolean).join("\n\n");
        return '<details class="nw-r"><summary>' + (im ? '<img loading="lazy" alt="" src="' + esc(pub("sp-evidence", im)) + '">' : "<i></i>") + "<span><b>" + esc(x.title) + "</b><small>" + esc([x.executor, day(x.date || x.at)].filter(Boolean).join(" · ")) + "</small></span></summary>" +
          (body ? "<p>" + esc(body) + "</p>" : "") + (x.images || []).slice(1, 4).map(function (p) { return '<img class="more" loading="lazy" alt="" src="' + esc(pub("sp-evidence", p)) + '">'; }).join("") + "</details>";
      }).join("");
    },
    grow: function (L) {
      return L.map(function (x) {
        return '<div class="nw-g"><span class="av"' + (x.photo ? ' style="background-image:url(\'' + esc(pub("public-photos", x.photo)) + "')\"" : "") + ">" + (x.photo ? "" : esc(String(x.who || "؟").charAt(0))) + "</span><div><b>" + esc(x.title) + "</b><small>" + esc([x.who, x.hours ? x.hours + " ساعات" : "", x.provider].filter(Boolean).join(" · ")) + "</small></div></div>";
      }).join("");
    }
  };
  var EMPTY = { next: "لا مواعيد قادمة خلال أسبوعين.", done: "لا توثيقات بعد.", grow: "لا أنشطة مهنية بعد." };
  async function paint() {
    var k = tab;
    box.innerHTML = '<button type="button" class="back" data-home>→ إشعاراتي</button><h2 class="nw-h">يحدث في لبيد</h2><div class="nw-t">' +
      TABS.map(function (t) { return '<button type="button" data-t="' + t[0] + '" class="' + (t[0] === k ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + '</div><div id="nwB"><div class="empty">جارٍ التحميل…</div></div>';
    var html;
    try { var L = (data[k] = data[k] || (await LOAD[k]())) || []; html = L.length ? DRAW[k](L) : '<div class="empty">' + EMPTY[k] + "</div>"; }
    catch (e) { delete data[k]; html = '<div class="empty">تعذر التحميل. <button type="button" data-t="' + k + '">إعادة المحاولة</button></div>'; }
    if (k === tab) box.querySelector("#nwB").innerHTML = html;
  }
  box.addEventListener("click", function (e) {
    var t = e.target.closest("[data-t]");
    if (t) { tab = t.dataset.t; paint(); } else if (e.target.closest("[data-home]")) location.hash = "";
  });
  return { open: function () { data = {}; paint(); }, refresh: function () { data = {}; return paint(); } };
};
