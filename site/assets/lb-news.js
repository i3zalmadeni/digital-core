/* «يحدث في لبيد» المصغّرة داخل «إشعارات لبيد»: ما يعني المعلم فقط. قراءة من دوال lb_* ولا تكتب شيئاً. */
window.lbNews = function (sb, box, esc) {
  var tab = "next", data = {}, A = "ar-SA-u-ca-gregory-nu-latn";
  var TABS = [["next", "القادم"], ["done", "التقارير"], ["grow", "النمو المهني"]];
  var KIND = { meeting: "اجتماع", program: "برنامج", task: "مهمة", deadline: "موعد", calendar: "تقويم" };
  var pub = function (b, p) { return window.APP_CONFIG.supabaseUrl + "/storage/v1/object/public/" + b + "/" + String(p).split("/").map(encodeURIComponent).join("/"); };
  var today = function () { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }); };
  var plus = function (d, n) { var x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-CA"); };
  var day = function (d) { return new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString(A, { weekday: "long", day: "numeric", month: "long" }); };
  var clock = function (e) { return e.starts_at ? new Date(e.starts_at).toLocaleTimeString(A, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }) : ""; };
  var rpc = async function (fn, a) { var r = await sb.rpc(fn, a); if (r.error) throw r.error; return r.data; };
  // أسماء برامج الخطة الأساسية بترتيب معرّفاتها (1..38) كما في lb_base_programs
  var BASE = ['رخصتي المهنية', 'الخطة المدرسية الإلكترونية', 'الخطة المدرسية الإلكترونية', 'نادي موهبة', 'المدرسة المؤثرة', 'خطة التحسين المدرسي', 'التعليم المتميز', 'استراتيجيات التدريس', 'التعلم الإلكتروني', 'المتعلم المفكر', 'ساعة برمجة', 'أدوات التقويم الذكية', 'مشروع نافس للقراءة', 'مشروع نافس للرياضيات', 'مشروع نافس للعلوم', 'مدرستي جاذبة', 'مدرستي جاذبة', 'فصلي تقني', 'تحسين التحصيل العلمي والدراسي', 'تنفيذ الدرس', 'الشراكة مع الأسرة والمجتمع', 'البرامج والأنشطة المدرسية الصفية وغير الصفية', 'وطن هو المجد', 'إلا وطني', 'الرقم المعلم', 'برنامج تبادل الزيارات', 'المهام الإشرافية', 'برنامج تبادل الزيارات', 'مدرستي آمنة', 'الإخلاء المدرسي', 'أنا مهيأ', 'الرحال الإنجليزي', 'الأب المعلم', 'الطالب الطبيب', 'راقٍ بأخلاقي', 'جائزة غياب صفر', 'جائزة الطالب المثالي – النسخة الأولى', 'جائزة غياب صفر'];
  var prog = "", shown = 10;
  // كل تقارير التنفيذ المعتمدة في الخطط الذكية، مع اسم برنامج كل تقرير
  async function reports() {
    var all = [], from = 0, q;
    do {
      q = await sb.from("sp_records").select("id,data,created_at").eq("col", "executions").order("created_at").order("id").range(from, from + 999);
      if (q.error) throw q.error;
      all = all.concat(q.data); from += 1000;
    } while (q.data.length === 1000);
    var names = {};
    BASE.forEach(function (n, i) { names[String(i + 1)] = n; });
    all.forEach(function (r) {
      var d = r.data || {};
      if (d.type === "add" && d.data) names["c-" + r.id] = d.data.name;
      else if (d.type === "edit" && d.fields && d.fields.name) names[d.progId] = d.fields.name;
    });
    return all.filter(function (r) { return !(r.data || {}).type; }).map(function (r) {
      var d = r.data;
      return Object.assign({}, d, { title: names[d.programId] || "توثيق تنفيذ", at: d.date || r.created_at,
        images: (d.images || []).filter(function (i) { return i && (/^https:\/\//.test(i.url || "") || /\.(png|jpe?g|webp|gif)$/i.test(i.id || "")); })
          .map(function (i) { return /^https:\/\//.test(i.url || "") ? i.url : pub("sp-evidence", i.id); }) });
    }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  }
  var LOAD = {
    next: async function () {
      var t = today(), w = await Promise.all([rpc("lb_week", { p_from: t }), rpc("lb_week", { p_from: plus(t, 7) })]);
      return w.flatMap(function (x) { return (x && x.events) || []; }).filter(function (e) { return KIND[e.kind] && e.day >= t && e.state !== "cancelled" && e.state !== "ended"; }).slice(0, 25);
    },
    done: reports,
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
      var names = Array.from(new Set(L.map(function (x) { return x.title; }))).sort(function (a, b) { return a.localeCompare(b, "ar"); });
      var F = prog ? L.filter(function (x) { return x.title === prog; }) : L;
      var img = function (u, c) { return '<img' + (c ? ' class="' + c + '"' : "") + ' loading="lazy" alt="" src="' + esc(u) + '">'; };
      var part = function (t, v) { return v ? "<h4>" + t + "</h4><p>" + esc(v) + "</p>" : ""; };
      return '<select id="nwP" aria-label="البرنامج"><option value="">كل البرامج (' + L.length + " تقريراً)</option>" + names.map(function (n) { return "<option" + (n === prog ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") + "</select>" +
        F.slice(0, shown).map(function (x) {
          var meta = [["المكان", x.location], ["المشاركون", x.participants], ["المستفيدون", x.beneficiaries]].filter(function (m) { return m[1]; });
          return '<details class="nw-r"><summary>' + (x.images[0] ? img(x.images[0]) : "<i></i>") + "<span><b>" + esc(x.title) + "</b><small>" + esc([x.executor, day(x.at)].filter(Boolean).join(" · ")) + "</small></span></summary>" +
            part("ما نُفِّذ", x.description) + part("المخرجات", x.outputs) + part("التحديات", x.challenges) + part("التوصيات", x.corrective) +
            meta.map(function (m) { return "<small>" + m[0] + ": " + esc(m[1]) + "</small>"; }).join("") +
            (x.images.length > 1 ? "<div>" + x.images.slice(1).map(function (u) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + img(u, "more") + "</a>"; }).join("") + "</div>" : "") + "</details>";
        }).join("") + (F.length > shown ? '<button type="button" class="nw-more" data-more>عرض المزيد (' + (F.length - shown) + ")</button>" : "");
    },
    grow: function (L) {
      return L.map(function (x) {
        return '<div class="nw-g"><span class="av"' + (x.photo ? ' style="background-image:url(\'' + esc(pub("public-photos", x.photo)) + "')\"" : "") + ">" + (x.photo ? "" : esc(String(x.who || "؟").charAt(0))) + "</span><div><b>" + esc(x.title) + "</b><small>" + esc([x.who, x.hours ? x.hours + " ساعات" : "", x.provider].filter(Boolean).join(" · ")) + "</small></div></div>";
      }).join("");
    }
  };
  var EMPTY = { next: "لا مواعيد قادمة خلال أسبوعين.", done: "لا تقارير بعد.", grow: "لا أنشطة مهنية بعد." };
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
    else if (e.target.closest("[data-more]")) { shown += 10; box.querySelector("#nwB").innerHTML = DRAW.done(data.done); }
  });
  box.addEventListener("change", function (e) { if (e.target.id === "nwP") { prog = e.target.value; shown = 10; box.querySelector("#nwB").innerHTML = DRAW.done(data.done); } });
  return { open: function () { data = {}; prog = ""; shown = 10; paint(); }, refresh: function () { data = {}; return paint(); } };
};
