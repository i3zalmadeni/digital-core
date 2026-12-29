/* «يحدث في لبيد» المصغّرة داخل «إشعارات لبيد»: المواعيد القادمة وتقارير التنفيذ. قراءة فقط ولا تكتب شيئاً. */
window.lbNews = function (sb, box, esc, whoami, turned, headed) {
  var data = {}, keep = 0, pick = { plan: "", who: "" }, find = "", finding = false, shown = 10, A = "ar-SA-u-ca-gregory-nu-latn";
  var TABS = [["next", "المواعيد القادمة"], ["done", "التقارير"]];
  var KIND = { meeting: "اجتماع", program: "برنامج", task: "مهمة", deadline: "موعد", calendar: "تقويم" };
  var icon = function (d) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; };
  var I = {
    pin: icon('<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
    clock: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    cal: icon('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    search: icon('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    plan: icon('<path d="M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01"/>')
  };
  var pub = function (b, p) { return window.APP_CONFIG.supabaseUrl + "/storage/v1/object/public/" + b + "/" + String(p).split("/").map(encodeURIComponent).join("/"); };
  var today = function () { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }); };
  var plus = function (d, n) { var x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-CA"); };
  var date = function (d, o) { return new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString(A, o); };
  var day = function (d) { return date(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }); };
  var clock = function (t) { return t ? new Date(t).toLocaleTimeString(A, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }) : ""; };
  var rpc = async function (fn, a) { var r = await sb.rpc(fn, a); if (r.error) throw r.error; return r.data; };
  var soft = async function (f) { try { return (await f()) || null; } catch (e) { return null; } };
  var rows = async function (q) { var r = await q; if (r.error) throw r.error; return r.data || []; };

  // صور المنسوبين: الصورة المنشورة، وإلا صورة ملفه المهني
  async function people() {
    if (data.people) return data.people;
    var S = (await soft(function () { return rows(sb.from("staff_members").select("id,full_name,public_photo_path,publish_public")); })) || [];
    var P = (await soft(function () { return rows(sb.from("pc_profiles").select("staff_id,avatar_path")); })) || [];
    var av = {}, m = {}, ids = (data.ids = {});
    P.forEach(function (p) { if (p.avatar_path) av[p.staff_id] = pub("pc-avatars", p.avatar_path); });
    S.forEach(function (s) {
      var u = s.publish_public && s.public_photo_path ? pub("public-photos", s.public_photo_path) : av[s.id] || "";
      m[s.id] = u; if (s.full_name) { m[s.full_name.trim()] = u; ids[s.full_name.trim()] = s.id; }
    });
    return (data.people = m);
  }
  // صورة المنسوب؛ إن عُرف معرّفه صارت زرًّا يفتح ملفه
  var avatar = function (name, url, cls, id) {
    var tag = id ? "button" : "span";
    return "<" + tag + ' class="nw-av ' + (cls || "") + '"' + (id ? ' type="button" data-p="' + esc(id) + '" aria-label="ملف ' + esc(name) + '"' : "") + (url ? ' style="background-image:url(\'' + esc(url) + "')\"" : "") + ">" + (url ? "" : esc(String(name || "؟").trim().charAt(0))) + "</" + tag + ">";
  };

  // خطة كل برنامج: خطط برامج الأساس (1..38) كما في الخطط الذكية، ثم ما أُضيف أو عُدّل
  var BASE_PLAN = "11111111111111111122223333333333333333";
  // أسماء برامج الخطة الأساسية بترتيب معرّفاتها (1..38) كما في lb_base_programs
  var BASE = ['رخصتي المهنية', 'الخطة المدرسية الإلكترونية', 'الخطة المدرسية الإلكترونية', 'نادي موهبة', 'المدرسة المؤثرة', 'خطة التحسين المدرسي', 'التعليم المتميز', 'استراتيجيات التدريس', 'التعلم الإلكتروني', 'المتعلم المفكر', 'ساعة برمجة', 'أدوات التقويم الذكية', 'مشروع نافس للقراءة', 'مشروع نافس للرياضيات', 'مشروع نافس للعلوم', 'مدرستي جاذبة', 'مدرستي جاذبة', 'فصلي تقني', 'تحسين التحصيل العلمي والدراسي', 'تنفيذ الدرس', 'الشراكة مع الأسرة والمجتمع', 'البرامج والأنشطة المدرسية الصفية وغير الصفية', 'وطن هو المجد', 'إلا وطني', 'الرقم المعلم', 'برنامج تبادل الزيارات', 'المهام الإشرافية', 'برنامج تبادل الزيارات', 'مدرستي آمنة', 'الإخلاء المدرسي', 'أنا مهيأ', 'الرحال الإنجليزي', 'الأب المعلم', 'الطالب الطبيب', 'راقٍ بأخلاقي', 'جائزة غياب صفر', 'جائزة الطالب المثالي – النسخة الأولى', 'جائزة غياب صفر'];
  var PLANS = { 1: "خطة تحسين نواتج التقويم الذاتي", 2: "خطة التحسين في مجالات الممارسات الإشرافية", 3: "الخطة التشغيلية 1448هـ" };

  // سجل الخطط الذكية: التقارير، وأسماء البرامج، وخطة كل برنامج
  async function records() {
    if (data.rec) return data.rec;
    var all = [], from = 0, q;
    do {
      q = await sb.from("sp_records").select("id,data,created_at").eq("col", "executions").order("created_at").order("id").range(from, from + 999);
      if (q.error) throw q.error;
      all = all.concat(q.data); from += 1000;
    } while (q.data.length === 1000);
    var names = {}, plan = {}, planName = Object.assign({}, PLANS);
    BASE.forEach(function (n, i) { names[String(i + 1)] = n; plan[String(i + 1)] = BASE_PLAN[i]; });
    ((await soft(function () { return rpc("lb_plans_detail"); })) || []).forEach(function (p) { if (p.name) planName[p.plan_id] = p.name; });
    all.forEach(function (r) {
      var d = r.data || {};
      if (d.type === "add" && d.data) { names["c-" + r.id] = d.data.name; plan["c-" + r.id] = d.data.plan_id; }
      else if (d.type === "edit" && d.fields) { if (d.fields.name) names[d.progId] = d.fields.name; if (d.fields.plan_id) plan[d.progId] = d.fields.plan_id; }
    });
    return (data.rec = { all: all, names: names, planOf: function (pid) { return planName[plan[pid]] || ""; } });
  }
  // كل تقارير التنفيذ المعتمدة في الخطط الذكية، مع اسم برنامج كل تقرير وخطته
  async function reports() {
    var R = await records(), P = await people();
    return R.all.filter(function (r) { return !(r.data || {}).type; }).map(function (r) {
      var d = r.data, who = String(d.executor || "").trim();
      return Object.assign({}, d, { sid: d.executor_staff_id || data.ids[who] || "", rid: String(r.id), title: R.names[d.programId] || "توثيق تنفيذ", plan: R.planOf(d.programId), at: d.date || r.created_at, who: who, face: P[d.executor_staff_id] || P[who] || "",
        images: (d.images || []).filter(function (i) { return i && (/^https:\/\//.test(i.url || "") || /\.(png|jpe?g|webp|gif)$/i.test(i.id || "")); })
          .map(function (i) { return /^https:\/\//.test(i.url || "") ? i.url : pub("sp-evidence", i.id); }) });
    }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  }
  // ما يخصّني: مجموعاتي وفرقي، ودعوات فريق التقويم الذاتي
  async function mine() {
    var u = whoami() || {}, g = {}, se = {};
    if (!u.id) return { name: "", groups: g, se: se };
    var C = (await soft(function () { return rows(sb.from("pc_communities").select("id,name,kind,leader_id")); })) || [];
    var M = (await soft(function () { return rows(sb.from("pc_community_members").select("community_id").eq("staff_id", u.id).eq("status", "active")); })) || [];
    C.forEach(function (c) {
      var lead = c.leader_id === u.id, member = M.some(function (m) { return m.community_id === c.id; });
      if (lead || member) g[c.id] = (lead ? "أنت قائد " : "أنت مدعو ضمن ") + (c.kind === "team" ? "فريق" : "مجموعة التعلم المهنية") + " «" + c.name + "»";
    });
    var V = (await soft(function () { return rows(sb.from("se_meeting_invitees").select("se_meetings(title,meeting_date)").eq("staff_id", u.id)); })) || [];
    V.forEach(function (v) { if (v.se_meetings) se[v.se_meetings.meeting_date + "|" + v.se_meetings.title] = 1; });
    return { name: String(u.name || "").trim(), groups: g, se: se };
  }
  // سبب ظهور الموعد ضمن «مواعيدك»، وإلا فهو موعد عام
  function why(e, m, plan) {
    var me = m.name && String(e.owner || "").indexOf(m.name) > -1;
    var c = String(e.link || "").match(/#\/community\/([^/?#]+)/);
    if (e.invite) return "أنت مدعو ضمن " + (e.team ? "«" + e.team + "»" : "اجتماع عام");
    if (c && m.groups[c[1]]) return m.groups[c[1]];
    if (e.sys === "saas" && e.kind === "meeting" && m.se[e.day + "|" + e.title]) return "أنت مدعو ضمن فريق التقويم الذاتي";
    if (me) return e.kind === "program" ? "أنت منفّذ البرنامج" + (plan ? " ضمن " + plan : "") : e.kind === "task" ? "مهمة مسندة إليك" : "أنت قائد هذا الموعد";
    return "";
  }
  async function events() {
    var t = today();
    var w = await Promise.all([rpc("lb_week", { p_from: t }), rpc("lb_week", { p_from: plus(t, 7) })]);
    var L = w.flatMap(function (x) { return (x && x.events) || []; }).filter(function (e) { return KIND[e.kind] && e.day >= t && e.state !== "cancelled" && e.state !== "ended"; });
    // دعواتي إلى الاجتماعات العامة واللجان: منها بطاقة الانضمام
    var my = await soft(function () { return rpc("mt_my"); });
    ((my && my.meetings) || []).forEach(function (x) {
      if (x.status !== "planned" || new Date(x.starts_at) < new Date() || !x.rsvp) return;
      L.push({ kind: "meeting", day: new Date(x.starts_at).toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }), title: x.title, team: x.body_name, starts_at: x.starts_at, place: x.location, invite: x.id, rsvp: x.rsvp });
    });
    var P = await people(), m = await mine(), R = await soft(records);
    L.forEach(function (e) {
      var pid = e.kind === "program" && String(e.link || "").split("#p-")[1];
      e.plan = pid && R ? R.planOf(pid) : "";
      e.face = P[String(e.owner || "").trim()] || "";
      e.sid = data.ids[String(e.owner || "").trim()] || "";
      e.why = why(e, m, e.plan);
    });
    return L.sort(function (a, b) { return (a.day + (a.starts_at || "")).localeCompare(b.day + (b.starts_at || "")); }).slice(0, 40);
  }

  // الاسم المختصر: الأول واسم العائلة، مع إبقاء المركّب منهما (عبد الله، آل فلان)
  function parts(name) {
    var w = String(name || "").trim().split(/\s+/), n = w.length;
    if (n < 2) return [w[0] || "", ""];
    var head = /^(عبد|أبو|ابو)$/.test(w[0]) && n > 2 ? 2 : 1;
    var tail = n - head > 1 && /^(آل|ال|أبو|ابو|بو|عبد)$/.test(w[n - 2]) ? 2 : 1;
    return [w.slice(0, head).join(" "), w.slice(n - tail).join(" ")];
  }
  var short = function (name) { return parts(name).join(" ").trim(); };
  var line = function (ic, text) { return text ? '<p class="nw-l">' + ic + "<span>" + esc(text) + "</span></p>" : ""; };
  // المكان قد يكون رابط اجتماع عن بعد
  var url = function (s) { var m = String(s || "").match(/https:\/\/\S+/); return m ? m[0] : ""; };
  // زر الانتقال إلى صفحة الموعد في بوابته
  function go(e) {
    var u = e.invite ? "/smart-meetings/meeting.html?id=" + encodeURIComponent(e.invite) : String(e.link || "");
    // صفحة التقويم المدرسي للفريق، فلا تظهر لغير المعنيّ بالموعد
    if (!/^\/(?!\/)/.test(u) || (/^\/self-evaluation\//.test(u) && !e.why)) return "";
    var to = e.kind === "program" ? "صفحة البرنامج" : /^\/self-evaluation\//.test(u) ? "التقويم المدرسي" : e.invite ? "صفحة الاجتماع" : /#\/community\//.test(u) ? (e.kind === "task" ? "صفحة المهمة في المجموعة" : "صفحة المجموعة") : "البوابة";
    return '<a class="nw-to" href="' + esc(u) + '" target="_blank" rel="noopener">انتقل إلى ' + to + "</a>";
  }
  function eventCard(e) {
    var t = today(), link = url(e.place), when = e.day === t ? "اليوم" : e.day === plus(t, 1) ? "غداً" : date(e.day, { weekday: "long" });
    var join = "";
    if (e.invite) join = '<div class="nw-join"><span>' + (e.rsvp === "pending" ? "دعوة للانضمام" : e.rsvp === "yes" ? "أكدت حضورك" : "أرسلت اعتذارك") + '</span><button type="button" class="' + (e.rsvp === "pending" ? "pri" : "") + '" data-invite="' + esc(e.invite) + '">' + (e.rsvp === "pending" ? "تأكيد الحضور" : "تفاصيل الدعوة") + "</button></div>";
    if (link) join += '<div class="nw-join"><span>اجتماع عن بعد</span><a class="nw-b pri" href="' + esc(link) + '" target="_blank" rel="noopener">انضم الآن</a></div>';
    return '<article class="nw-ev ' + e.kind + (e.why ? " mine" : "") + '"><div class="nw-when"><small>' + esc(when) + "</small><b>" + esc(date(e.day, { day: "numeric" })) + "</b><small>" + esc(date(e.day, { month: "long" })) + "</small></div>" +
      '<div class="nw-body">' + (e.why ? '<p class="nw-why">' + esc(e.why) + "</p>" : "") + "<em>" + KIND[e.kind] + (e.state === "running" ? " · جارٍ الآن" : "") + "</em><h3>" + esc(e.title) + "</h3>" +
      line(I.clock, clock(e.starts_at)) + line(I.pin, link ? "عن بعد" : e.place) + (e.why ? "" : line(I.plan, e.plan ? "ضمن " + e.plan : e.team)) +
      (e.owner ? '<div class="nw-who">' + avatar(e.owner, e.face, "", e.sid) + "<span><small>المنفّذ</small><b>" + esc(short(e.owner)) + "</b></span></div>" : "") + join + go(e) + "</div></article>";
  }
  var person = function (x, cls) { return x.who ? '<div class="nw-who">' + avatar(x.who, x.face, cls, x.sid) + "<span><small>منفّذ البرنامج</small><b>" + esc(short(x.who)) + "</b></span></div>" : ""; };
  var facts = function (x) { return line(I.cal, "تاريخ التنفيذ: " + day(x.at)) + line(I.plan, x.plan); };
  var pic = function (u) { return '<img loading="lazy" decoding="async" alt="" src="' + esc(u) + '">'; };
  var ago = function (d) {
    var n = Math.round((new Date(today() + "T12:00:00") - new Date(String(d).slice(0, 10) + "T12:00:00")) / 864e5);
    return n === 0 ? "اليوم" : n === 1 ? "أمس" : n === 2 ? "قبل يومين" : n > 2 && n < 11 ? "قبل " + n + " أيام" : date(d, { day: "numeric", month: "long" });
  };
  // التقرير على هيئة منشور: صورة المنفّذ جانباً، ثم اسمه وما نفّذه وصورة التنفيذ
  function reportCard(x) {
    var text = String(x.description || x.outputs || "").replace(/\s+/g, " ").trim(), who = short(x.who) || "منفّذ غير مسمّى";
    return '<article class="nw-rc" data-post="' + esc(x.rid) + '">' + avatar(who, x.face, "", x.sid) + '<div class="nw-pb"><p class="nw-ph"><b>' + esc(who) + "</b><time>" + esc(ago(x.at)) + "</time></p>" +
      (x.plan ? '<p class="nw-pp">' + esc(x.plan) + "</p>" : "") + "<h3>" + esc(x.title) + "</h3>" + (text ? '<p class="nw-x">' + esc(text) + "</p>" : "") +
      (x.images[0] ? '<div class="nw-shot">' + pic(x.images[0]) + (x.images.length > 1 ? "<span>" + x.images.length + " صور</span>" : "") + "</div>" : "") +
      '<div class="nw-pa">' + (x.location ? "<span>" + I.pin + esc(x.location) + "</span>" : "") + '<button type="button" class="nw-open" data-r="' + esc(x.rid) + '">التقرير كاملاً</button></div></div></article>';
  }
  var order = "most";
  // دوائر المنفّذين أعلى الخط الزمني، والضغط عليها يفرز تقاريره
  function faces(L) {
    var seen = {}, list = [];
    L.forEach(function (x) { if (x.who && !seen[x.who]) list.push(x); if (x.who) seen[x.who] = (seen[x.who] || 0) + 1; });
    list.sort(function (a, b) { return (order === "most" && seen[b.who] - seen[a.who]) || short(a.who).localeCompare(short(b.who), "ar"); });
    var by = function (k, t) { return '<button type="button" data-sort="' + k + '" aria-pressed="' + (order === k) + '">' + t + "</button>"; };
    var one = function (v, face, label, sid) { return '<button type="button" class="nw-st' + (pick.who === v ? " on" : "") + '"' + (sid ? ' data-sid="' + esc(sid) + '"' : "") + ' data-face="' + esc(v) + '" aria-pressed="' + (pick.who === v) + '"><i>' + face + "</i>" + label.map(function (t) { return t ? "<span>" + esc(t) + "</span>" : ""; }).join("") + "</button>"; };
    return '<div class="nw-order" role="group" aria-label="ترتيب المعلمين">' + by("most", "الأكثر تقارير") + by("abc", "أبجديًا") + '</div><div class="nw-sts">' + one("", '<span class="nw-av">الكل</span>', ["الجميع"]) + list.map(function (x) { return one(x.who, avatar(x.who, x.face) + '<em class="nw-num" aria-label="عدد التقارير ' + seen[x.who] + '">' + seen[x.who] + "</em>", parts(x.who), x.sid); }).join("") + "</div>";
  }
  function reportPage(x) {
    var part = function (t, v) { return v ? "<h4>" + t + "</h4><p>" + esc(v) + "</p>" : ""; };
    var meta = [["مكان التنفيذ", x.location], ["الوقت / المدة", x.time], ["المشاركون", x.participants], ["المستفيدون", x.beneficiaries]].filter(function (m) { return m[1]; });
    return '<button type="button" class="back" data-list>→ كل التقارير</button><article class="nw-page"><header class="nw-hero' + (x.images[0] ? "" : " none") + '">' + (x.images[0] ? pic(x.images[0]).replace('loading="lazy" ', "") : "") + "<h2>" + esc(x.title) + '</h2></header><i class="nw-strip"></i><div class="nw-in">' + person(x, "big") + facts(x) +
      part("ما نُفِّذ", x.description) + part("المخرجات", x.outputs) + part("التحديات", x.challenges) + part("التوصيات", x.corrective) +
      (meta.length ? "<dl>" + meta.map(function (m) { return "<dt>" + m[0] + "</dt><dd>" + esc(m[1]) + "</dd>"; }).join("") + "</dl>" : "") +
      '<a class="nw-b pri nw-go" href="/smart-plans/' + (x.programId != null ? "#p-" + encodeURIComponent(x.programId) : "") + '" target="_blank" rel="noopener">اطّلع على التقرير في بوابة الخطط الذكية</a></div></article>';
  }
  // ملف المنسوب: أساسياته ثم أعماله في أنظمة النواة. لا تواصل هنا. ما لا تسمح القاعدة للمستخدم بقراءته لا يظهر
  async function profile(id) {
    var list = function (f) { return soft(function () { return rows(f()); }).then(function (x) { return x || []; }); };
    var P = await people();
    var r = await Promise.all([
      list(function () { return sb.from("staff_members").select("id,full_name,job_title,category,specialty,qualification").eq("id", id); }),
      list(function () { return sb.from("pc_profiles").select("staff_id,headline,experience_years,subjects,grades").eq("staff_id", id); }),
      list(function () { return sb.from("job_titles").select("code,category,name_ar"); }),
      list(function () { return sb.from("pc_community_members").select("community_id,role,status,staff_id").eq("staff_id", id); }),
      list(function () { return sb.from("pc_communities").select("id,name,kind,status,leader_id"); }),
      list(function () { return sb.from("academic_years").select("id").eq("status", "current"); }),
      list(function () { return sb.from("teaching_assignments").select("year_id,section_id,subject_code,staff_id").eq("staff_id", id); }),
      list(function () { return sb.from("class_sections").select("id,name,grade_code"); }),
      list(function () { return sb.from("subjects").select("code,name_ar,sort_order"); }),
      list(function () { return sb.from("grade_levels").select("code,name_ar,sort_order"); }),
      list(function () { return sb.from("pc_growth_records").select("staff_id,title,provider,hours,done_on,status,note,file_path").eq("staff_id", id).eq("status", "approved"); }),
      list(function () { return sb.from("assignments").select("id,assignment_no,kind,title,status,current_version,staff_id,assignment_versions(version_no,title,description,tasks,notes,attachments,start_date,end_date,supervisor_id,ack_at)").eq("staff_id", id); }),
      soft(reports).then(function (x) { return x || []; })
    ]);
    var mineOnly = function (L) { return L.filter(function (x) { return String(x.staff_id) === String(id); }); };
    var s = r[0].find(function (x) { return String(x.id) === String(id); }), p = mineOnly(r[1])[0] || {};
    var back = '<button type="button" class="back" data-back>→ رجوع</button>';
    if (!s) return { head: null, html: back + '<div class="empty">تعذر عرض الملف.</div>' };
    var job = (r[2].find(function (j) { return j.code === s.job_title && j.category === s.category; }) || {}).name_ar || "";
    var some = function (v) { return Array.isArray(v) ? v.filter(Boolean) : v ? [v] : []; };
    var uniq = function (a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); };
    var part = function (t, body) { return body ? '<section class="nw-ps"><h3>' + t + '</h3><div class="nw-pc">' + body + "</div></section>" : ""; };

    // إسناد التدريس في العام الحالي: الصفوف وفصولها، والمواد. وإلا ما كتبه في ملفه المهني
    var year = (r[5][0] || {}).id, T = mineOnly(r[6]).filter(function (t) { return !year || t.year_id === year; });
    var by = function (L, k, v) { return L.find(function (x) { return x[k] === v; }) || {}; };
    var order = function (code) { return by(r[9], "code", code).sort_order || 99; };
    var G = {};
    T.forEach(function (t) { var c = by(r[7], "id", t.section_id); if (!c.grade_code) return; (G[c.grade_code] = G[c.grade_code] || []).push(String(c.name || "").replace(/^فصل\s*/, "")); });
    var classes = Object.keys(G).sort(function (a, b) { return order(a) - order(b); }).map(function (code) {
      var n = uniq(G[code]).sort(function (a, b) { return a.localeCompare(b, "ar", { numeric: true }); });
      return (by(r[9], "code", code).name_ar || code) + ": " + (n.length > 1 ? "الفصول " : "الفصل ") + n.join("، ");
    });
    if (!classes.length) classes = some(p.grades);
    var subjects = uniq(T.map(function (t) { return by(r[8], "code", t.subject_code).name_ar; }));
    if (!subjects.length) subjects = some(p.subjects);
    var facts = [["التخصص", s.specialty], ["المؤهل", s.qualification], ["الخبرة", p.experience_years ? p.experience_years + " سنة" : ""], ["المواد", subjects.join("، ")], ["الصفوف المسندة", classes.join("\n")]].filter(function (x) { return x[1]; });
    var about = facts.length ? "<dl>" + facts.map(function (x) { return "<dt>" + x[0] + '</dt><dd style="white-space:pre-line">' + esc(x[1]) + "</dd>"; }).join("") + "</dl>" : "";

    var joined = mineOnly(r[3]).filter(function (m) { return m.status === "active"; }).map(function (m) {
      var g = r[4].find(function (x) { return x.id === m.community_id && x.status === "active"; });
      return g ? { id: g.id, name: g.name, kind: g.kind, role: g.leader_id === m.staff_id ? "قائد" : "عضو" } : null;
    }).filter(Boolean);
    var plc = joined.filter(function (g) { return g.kind !== "team"; });
    var teams = joined.filter(function (g) { return g.kind === "team"; });

    var growth = mineOnly(r[10]).filter(function (g) { return g.status === "approved"; });
    var hours = Math.round(growth.reduce(function (n, g) { return n + (+g.hours || 0); }, 0) * 10) / 10;
    var duties = mineOnly(r[11]).map(function (a) {
      var v = (a.assignment_versions || []).find(function (x) { return x.version_no === a.current_version; });
      return v && v.ack_at && a.status !== "cancelled" ? { id: a.id, no: a.assignment_no, kind: a.kind, v: v, title: v.title || a.title, at: v.ack_at } : null;
    }).filter(Boolean);
    var done = r[12].filter(function (x) { return String(x.sid) === String(id); });

    // أعماله سجلّ يُرجع إليه: كل عمل باسمه وتاريخه. القائمة الطويلة تعرض ثلاثة ثم الباقي عند الطلب
    var on = function (d) { return d ? date(d, { day: "numeric", month: "long", year: "numeric" }) : ""; };
    var row = function (t, meta, badge, tone, body) { return '<details class="nw-row"><summary class="nw-it"><i class="nw-dot ' + (tone || "") + '"></i><span class="nw-grow"><b>' + esc(t) + "</b>" + (meta.filter(Boolean).length ? "<small>" + esc(meta.filter(Boolean).join(" · ")) + "</small>" : "") + "</span>" + (badge ? '<em class="nw-bdg ' + (tone || "") + '">' + esc(badge) + "</em>" : "") + '<i class="nw-chev" aria-hidden="true"></i></summary><div class="nw-more-in">' + body + "</div></details>"; };
    var info = function (L) { L = L.filter(function (x) { return x[1]; }); return L.length ? "<dl>" + L.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>" : ""; };
    var sec = function (t, v) { return v ? "<h4>" + t + "</h4><p>" + esc(v) + "</p>" : ""; };
    var link = function (href, t) { return '<a class="nw-go2" href="' + esc(href) + '" target="_blank" rel="noopener">' + t + "</a>"; };
    var mine = String((whoami() || {}).id) === String(id);
    var names = {};
    if (duties.length) (await list(function () { return sb.from("staff_members").select("id,full_name").in("id", uniq(duties.map(function (d) { return d.v.supervisor_id; }))); })).forEach(function (x) { names[x.id] = x.full_name; });
    var recs = function (t, L, total) { return L.length ? '<section class="nw-ps nw-list"><header><h3>' + t + "</h3><span>" + esc(total || L.length) + "</span></header>" + L.slice(0, 3).join("") + (L.length > 3 ? '<details class="nw-all"><summary>عرض الكل (' + L.length + ")</summary>" + L.slice(3).join("") + "</details>" : "") + "</section>" : ""; };
    var latest = function (k) { return function (a, b) { return String(b[k] || "").localeCompare(String(a[k] || "")); }; };
    var hrs = function (n) { n = +n || 0; return n ? (n === 1 ? "ساعة واحدة" : n === 2 ? "ساعتان" : n + (n % 100 >= 3 && n % 100 <= 10 ? " ساعات" : " ساعة")) : ""; };
    var head = [p.headline, [job, s.specialty].filter(Boolean).join("، ")].filter(Boolean);
    // الاسم والصورة في ترويسة الصفحة كالرئيسية، والبيانات تحتها
    return { head: { name: s.full_name, sub: head.join("\n"), face: P[s.id] }, html: back + '<article class="nw-prof">' +
      part("المعلومات الأساسية", about) +
      recs("ساعات النمو المهني المعتمدة", growth.sort(latest("done_on")).map(function (g) {
        return row(g.title, [hrs(g.hours), g.provider, on(g.done_on)], "معتمد", "ok", info([["الجهة", g.provider], ["التاريخ", on(g.done_on)], ["الساعات", hrs(g.hours)]]) + sec("ملاحظة", g.note) +
          (mine && g.file_path ? '<button type="button" class="nw-go2" data-cert="' + esc(g.file_path) + '">افتح الشهادة</button>' : "") +
          link("/teachers-community/" + (mine ? "#/growth" : "#/teacher/" + encodeURIComponent(id)), "انتقل إلى سجل النمو المهني")); }), hrs(hours)) +
      recs("البرامج المنفّذة", done.map(function (x) {
        return row(x.title, [x.plan, on(x.at)], "موثّق", "info", info([["الخطة", x.plan], ["تاريخ التنفيذ", on(x.at)], ["المكان", x.location]]) + sec("ما نُفِّذ", x.description) +
          '<button type="button" class="nw-go2" data-mine="' + esc(x.rid) + '">التفاصيل هنا</button>' +
          link("/smart-plans/" + (x.programId != null ? "#p-" + encodeURIComponent(x.programId) : ""), "انتقل إلى التقرير في الخطط الذكية")); })) +
      recs("التكليفات المعتمدة", duties.map(function (d) {
        var v = d.v, tasks = String(v.tasks || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        return row(d.title, [d.at ? "أُقرّ في " + on(d.at) : ""], "معتمد", "ok", info([["رقم التكليف", d.no], ["النوع", d.kind === "primary" ? "أساسي" : "فرعي"], ["المدة", [on(v.start_date), on(v.end_date)].filter(Boolean).join(" – ")], ["المسؤول المباشر", names[v.supervisor_id]]]) +
          sec("الوصف والأهداف", v.description) + (tasks.length ? "<h4>المهام والمسؤوليات</h4><ul>" + tasks.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") + sec("التوجيهات والملاحظات", v.notes) +
          (v.attachments || []).map(function (f) { return '<button type="button" class="nw-go2" data-file="' + esc(f.path) + '">' + esc(f.name) + "</button>"; }).join("") +
          link("/digital-core/assignment.html?id=" + encodeURIComponent(d.id), "انتقل إلى التكليف في النواة الرقمية")); })) +
      recs("المجتمعات المهنية", plc.map(function (g) { return row(g.name, [], g.role, "gold", info([["صفتك", mine ? g.role : ""], ["الصفة", mine ? "" : g.role]]) + link("/teachers-community/#/community/" + encodeURIComponent(g.id), "انتقل إلى المجتمع")); })) +
      recs("اللجان والفرق", teams.map(function (g) { return row(g.name, [], g.role, "gold", info([["صفتك", mine ? g.role : ""], ["الصفة", mine ? "" : g.role]]) + link("/teachers-community/#/community/" + encodeURIComponent(g.id), "انتقل إلى الفريق")); })) +
      '<a class="nw-full" href="/teachers-community/#/teacher/' + esc(encodeURIComponent(s.id)) + '">انتقل إلى الملف المهني</a></article>' };
  }
  var DRAW = {
    next: function (L) { return '<div class="nw-grid">' + L.map(eventCard).join("") + "</div>"; },
    done: function (L) {
      var M = L.filter(named);
      // عدد كل خيار يُحسب بعد تطبيق البحث والفرز الآخر
      var select = function (f) {
        var k = f[0], n = {};
        M.forEach(function (x) { if (x[k] && FILTERS.every(function (o) { return o[0] === k || !pick[o[0]] || x[o[0]] === pick[o[0]]; })) n[x[k]] = (n[x[k]] || 0) + 1; });
        if (pick[k] && !n[pick[k]]) n[pick[k]] = 0;
        return '<label class="nw-f"><span>' + f[1] + '</span><select data-f="' + k + '"><option value="">' + f[2] + "</option>" +
          Object.keys(n).sort(function (a, b) { return a.localeCompare(b, "ar"); }).map(function (v) { return '<option value="' + esc(v) + '"' + (v === pick[k] ? " selected" : "") + ">" + esc(k === "who" ? short(v) : v) + " (" + n[v] + ")</option>"; }).join("") + "</select></label>";
      };
      return faces(L) + '<div class="nw-fs">' + FILTERS.map(select).join("") + '<button type="button" class="nw-sb' + (finding ? " on" : "") + '" data-search aria-label="البحث باسم البرنامج" aria-expanded="' + finding + '">' + I.search + "</button></div>" +
        (finding ? '<input type="search" id="nwQ" enterkeyhint="search" autocomplete="off" placeholder="اكتب اسم البرنامج" aria-label="اسم البرنامج" value="' + esc(find) + '">' : "") +
        '<div id="nwR">' + results(L) + "</div>";
    }
  };
  var FILTERS = [["plan", "حسب الخطة", "كل الخطط"], ["who", "حسب المنفّذ", "كل المنفّذين"]];
  // البحث لا يفرّق بين صور الهمزة والتاء المربوطة والتشكيل
  var plain = function (t) { return String(t || "").replace(/[\u064B-\u065F\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim().toLowerCase(); };
  var named = function (x) { return plain(x.title).indexOf(plain(find)) > -1; };
  function results(L) {
    var F = L.filter(function (x) { return named(x) && FILTERS.every(function (f) { return !pick[f[0]] || x[f[0]] === pick[f[0]]; }); });
    var on = find || FILTERS.some(function (f) { return pick[f[0]]; });
    return '<p class="nw-count">عدد التقارير: <b>' + F.length + "</b>" + (on ? '<button type="button" data-clear>إلغاء الفرز</button>' : "") + "</p>" +
      (F.length ? '<div class="nw-feed"><i class="nw-strip"></i>' + F.slice(0, shown).map(reportCard).join("") + "</div>" : '<div class="empty">لا تقرير بهذا الاسم أو الفرز.</div>') +
      (F.length > shown ? '<button type="button" class="nw-more" data-more>عرض المزيد (' + (F.length - shown) + ")</button>" : "");
  }
  var LOAD = { next: events, done: reports };
  var EMPTY = { next: "لا مواعيد قادمة خلال أسبوعين.", done: "لا تقارير بعد." };

  // العنوان: #news للمواعيد، و#news/done للتقارير، و#news/r/المعرّف لصفحة التقرير
  function at() { var p = location.hash.split("/"); return p[1] === "p" ? { tab: "done", person: decodeURIComponent(p[2] || "") } : p[1] === "r" ? { tab: "done", id: decodeURIComponent(p[2] || "") } : { tab: p[1] === "done" ? "done" : "next" }; }
  var seq = 0, shownAt = "", depth = 0, fromProfile = false;
  // تُحرَّك الصفحة عند الانتقال إليها فقط، لا عند الفرز داخلها
  function moveTo(w) {
    var h = location.hash; if (h === shownAt) return;
    var d = w.person || w.id ? 2 : 1, back = d < depth || (d === 1 && depth === 1 && w.tab === "next");
    shownAt = h; depth = d; if (turned) turned(back);
  }
  async function paint() {
    var w = at(), k = w.tab, n = ++seq;
    if (headed) headed(w.person ? { name: "", sub: "", face: null } : null);
    if (w.person) {
      box.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
      var card = await profile(w.person);
      if (n === seq) { if (headed) headed(card.head); box.innerHTML = card.html; moveTo(w); scrollTo(0, 0); }
      return;
    }
    var head = w.id ? "" : '<button type="button" class="back" data-home>→ إشعاراتي</button><h2 class="nw-h">' + (k === "done" ? "تقارير لبيد" : "المواعيد القادمة") + "</h2>";
    if (!data[k]) box.innerHTML = head + '<div class="empty">جارٍ التحميل…</div>';
    var html;
    try {
      var L = (data[k] = data[k] || (await LOAD[k]())) || [];
      if (w.id) {
        var x = L.find(function (i) { return i.rid === w.id; });
        html = x ? reportPage(x) : '<button type="button" class="back" data-list>→ كل التقارير</button><div class="empty">لم يعد هذا التقرير متاحاً.</div>';
      } else html = L.length ? DRAW[k](L) : '<div class="empty">' + EMPTY[k] + "</div>";
    } catch (e) { delete data[k]; html = '<div class="empty">تعذر التحميل. <button type="button" data-again>إعادة المحاولة</button></div>'; }
    if (n !== seq) return;
    box.innerHTML = head + html;
    moveTo(w);
    scrollTo(0, w.id ? 0 : keep);
  }

  // «ستوري لبيد»: البرامج المنفّذة بملء الشاشة، واحداً بعد آخر
  var closeStory = null, moved = false;
  var leave = function () { if (moved) history.back(); else location.replace("#"); };
  // تُفتح الستوري فوق الصفحة الحالية مباشرة، وتُحمَّل التقارير وهي مفتوحة
  function openStory() {
    if (closeStory) return;
    var w = document.createElement("div");
    w.className = "st-ov st-wait"; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", "ستوري لبيد");
    w.innerHTML = '<button type="button" class="st-x" aria-label="إغلاق">×</button><p role="status"><i></i>ستوري لبيد</p>';
    w.querySelector(".st-x").onclick = leave;
    closeStory = function () { w.remove(); document.documentElement.style.overflow = ""; closeStory = null; };
    document.body.appendChild(w); document.documentElement.style.overflow = "hidden";
    (data.done ? Promise.resolve(data.done) : reports()).then(function (L) {
      data.done = L; if (!w.isConnected) return; closeStory(); story(L);
    }, function () { if (w.isConnected) w.querySelector("p").textContent = "تعذر تحميل الستوري. أغلقها وأعد المحاولة."; });
  }
  function story(all) {
    if (closeStory) return;
    var L = all.filter(function (x) { return x.images[0]; }), i = 0, t0 = 0, x0 = 0, y0 = 0;
    if (!L.length) { leave(); return; }
    var el = document.createElement("div"), from = document.activeElement;
    el.className = "st-ov"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "ستوري لبيد");
    el.innerHTML = '<div class="st-box"><img class="st-bg" alt="" draggable="false"><div class="st-stage"><img class="st-prev" alt="" draggable="false"><img class="st-img" alt="" draggable="false"><div class="st-shade"></div></div>' +
      '<div class="st-top"><div class="st-bars">' + L.map(function () { return "<i><b></b></i>"; }).join("") + '</div><div class="st-head"><span class="st-end"><span class="st-count" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5"/><circle class="f" cx="18" cy="18" r="15.5" pathLength="1"/></svg><b></b></span><strong>ستوري لبيد <small class="st-n"></small></strong></span><button type="button" class="st-x" aria-label="إغلاق">×</button></div>' +
      '<div class="st-thumbs">' + L.map(function (x, k) { return '<button type="button" data-n="' + k + '" aria-label="' + esc(x.title) + '"><i><img loading="lazy" decoding="async" alt="" src="' + esc(x.images[0]) + '"></i></button>'; }).join("") + "</div></div>" +
      '<button type="button" class="st-nav st-nx" aria-label="البرنامج التالي"></button><button type="button" class="st-nav st-pv" aria-label="البرنامج السابق"></button><div class="st-cap"><div class="st-text"></div><div class="st-row"><div class="st-card"></div><button type="button" class="st-read"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/></svg>التفاصيل</button></div></div></div>';
    var q = function (s) { return el.querySelector(s); }, img = q(".st-img"), prev = q(".st-prev"), text = q(".st-text"), strip = q(".st-thumbs"), thumbs = strip.children, num = q(".st-count b"), card = q(".st-card"), stage = q(".st-stage"), bars = el.querySelectorAll(".st-bars i");
    var go = function (n) {
      if (n >= L.length) return leave();
      i = Math.max(0, n);
      var x = L[i], who = short(x.who) || "منفّذ غير مسمّى";
      // أشرطة التقدّم على دفعات من 20 حتى لا تتلاشى مع كثرة البرامج
      [].forEach.call(bars, function (b, k) { b.className = k < i ? "st-done" : ""; b.hidden = Math.floor(k / 20) !== Math.floor(i / 20); });
      q(".st-n").textContent = i + 1 + " من " + L.length;
      // الصورة السابقة تبقى تحت الجديدة حتى تظهر الجديدة بالتدريج
      if (img.getAttribute("src")) prev.src = img.src;
      el.classList.remove("st-ready"); void el.offsetWidth; bars[i].className = "st-now"; el.classList.toggle("st-alt", i % 2 === 1);
      // المؤقّت لا يبدأ إلا بعد ظهور الصورة
      img.onload = img.onerror = function () { el.classList.add("st-ready"); };
      img.src = x.images[0]; q(".st-bg").src = x.images[0];
      var about = String(x.description || x.outputs || "").replace(/\s+/g, " ").trim();
      text.innerHTML = "<h2>" + String(x.title).split(/\s+/).map(function (w, k) { return '<span class="st-w"><span style="--i:' + k + '">' + esc(w) + "</span></span>"; }).join(" ") + "</h2>" + (about ? "<p>" + esc(about) + "</p>" : "");
      card.innerHTML = avatar(who, x.face, "", x.sid) + "<span><small>منفّذ البرنامج</small><b>" + esc(who) + '</b></span>';
      // المصغّرة الحالية تبقى في وسط الشريط
      [].forEach.call(thumbs, function (t, k) { t.className = k === i ? "st-on" : k < i ? "st-seen" : ""; });
      var a = thumbs[i].getBoundingClientRect(), b = strip.getBoundingClientRect();
      strip.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: "smooth" });
      num.textContent = 8;
      q(".st-read").setAttribute("aria-label", "تفاصيل تقرير " + x.title);
      if (L[i + 1]) new Image().src = L[i + 1].images[0];
    };
    var key = function (e) { if (e.key === "Escape") leave(); else if (e.key === "ArrowLeft") go(i + 1); else if (e.key === "ArrowRight") go(i - 1); };
    var hide = function () { el.classList.toggle("st-held", document.hidden); };
    el.addEventListener("animationend", function (e) { if (e.target.parentNode === bars[i]) go(i + 1); });
    q(".st-x").onclick = leave;
    q(".st-nx").onclick = function () { go(i + 1); }; q(".st-pv").onclick = function () { go(i - 1); };
    strip.addEventListener("click", function (e) { var t = e.target.closest("[data-n]"); if (t && +t.dataset.n !== i) go(+t.dataset.n); });
    // العدّ التنازلي يقرأ من حركة الشريط نفسها، فيقف حين تقف
    var tick = setInterval(function () {
      var a = bars[i].firstChild.getAnimations()[0];
      num.textContent = Math.max(1, Math.ceil(8 - (a ? a.currentTime || 0 : 0) / 1000));
    }, 100);
    card.onclick = function (e) { var a = e.target.closest("[data-p]"); if (a) location.replace("#news/p/" + encodeURIComponent(a.dataset.p)); };
    card.addEventListener("pointerdown", function (e) { if (e.target.closest("[data-p]")) e.stopPropagation(); });
    card.addEventListener("pointerup", function (e) { if (e.target.closest("[data-p]")) e.stopPropagation(); });
    q(".st-read").onclick = function () { location.replace("#news/r/" + encodeURIComponent(L[i].rid)); };
    // لمسة: يسار الشاشة للتالي ويمينها للسابق. الضغط المطوّل يوقف، والسحب لأسفل يغلق
    stage.addEventListener("pointerdown", function (e) { t0 = Date.now(); x0 = e.clientX; y0 = e.clientY; el.classList.add("st-held"); });
    stage.addEventListener("pointercancel", function () { el.classList.remove("st-held"); });
    stage.addEventListener("pointerup", function (e) {
      el.classList.remove("st-held");
      if (e.clientY - y0 > 70) return leave();
      if (Date.now() - t0 > 300 || Math.abs(e.clientX - x0) > 30) return;
      var r = stage.getBoundingClientRect();
      go((e.clientX - r.left) / r.width > 0.66 ? i - 1 : i + 1);
    });
    stage.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    document.addEventListener("keydown", key); document.addEventListener("visibilitychange", hide);
    closeStory = function () {
      clearInterval(tick);
      document.removeEventListener("keydown", key); document.removeEventListener("visibilitychange", hide);
      el.remove(); document.documentElement.style.overflow = ""; closeStory = null; if (from && from.focus) from.focus({ preventScroll: true });
    };
    document.body.appendChild(el); document.documentElement.style.overflow = "hidden"; q(".st-x").focus(); go(0);
  }
  addEventListener("hashchange", function () { moved = true; if (location.hash !== "#news/story" && closeStory) closeStory(); });
  box.addEventListener("click", function (e) {
    var b = e.target.closest("button"), post = e.target.closest("[data-post]");
    if (!b) { if (post) { keep = scrollY; location.hash = "news/r/" + encodeURIComponent(post.dataset.post); } return; }
    // في التقارير: الضغط على صورة المعلم يفرز تقاريره، لا يفتح ملفه
    if (b.dataset.p && /^#news\/(done$|r\/)/.test(location.hash)) {
      var his = (data.done || []).find(function (i) { return String(i.sid) === b.dataset.p; });
      if (his) { pick.who = his.who; shown = 10; keep = 0; if (location.hash === "#news/done") paint(); else location.hash = "news/done"; return; }
    }
    var path = b.dataset.cert || b.dataset.file;
    if (path) {
      var win = window.open("", "_blank");
      sb.storage.from(b.dataset.cert ? "pc-certificates" : "assignment-files").createSignedUrl(path, 300).then(function (r) {
        var u = r.data && r.data.signedUrl; if (!u) { if (win) win.close(); b.textContent = "تعذر فتح الملف"; return; }
        if (win) win.location = u; else location.href = u;
      });
      return;
    }
    if (b.dataset.mine) { keep = scrollY; fromProfile = true; location.hash = "news/r/" + encodeURIComponent(b.dataset.mine); return; }
    if (b.dataset.done) { pick.who = b.dataset.done; shown = 10; location.hash = "news/done"; return; }
    if (b.dataset.p) { if (!/^#news\/p\//.test(location.hash)) { keep = scrollY; location.hash = "news/p/" + encodeURIComponent(b.dataset.p); } return; }
    if (b.dataset.sort) { order = b.dataset.sort; keep = scrollY; paint(); return; }
    if ("back" in b.dataset) { history.back(); return; }
    if ("face" in b.dataset) { pick.who = b.dataset.face; shown = 10; keep = scrollY; var x = box.querySelector(".nw-sts").scrollLeft; paint().then(function () { box.querySelector(".nw-sts").scrollLeft = x; }); return; }
    if (b.dataset.t) { keep = 0; location.hash = b.dataset.t === "done" ? "news/done" : "news"; }
    else if (b.dataset.r) { keep = scrollY; location.hash = "news/r/" + encodeURIComponent(b.dataset.r); }
    else if (b.dataset.invite) location.hash = "go=" + encodeURIComponent("/smart-meetings/meeting.html?id=" + b.dataset.invite);
    else if ("home" in b.dataset) location.hash = "";
    else if ("list" in b.dataset) { if (fromProfile) { fromProfile = false; history.back(); } else location.hash = "news/done"; }
    else if ("again" in b.dataset) paint();
    else if ("search" in b.dataset) {
      finding = !finding; if (!finding) { find = ""; shown = 10; }
      // التركيز داخل اللمسة نفسها حتى تظهر لوحة مفاتيح الآيفون
      keep = scrollY; paint(); var q = box.querySelector("#nwQ"); if (q) q.focus({ preventScroll: true });
    }
    else if ("clear" in b.dataset) { pick = { plan: "", who: "" }; find = ""; finding = false; shown = 10; keep = 0; paint(); }
    else if ("more" in b.dataset) { shown += 10; keep = scrollY; paint(); }
  });
  // تمييز المنشور الملموس: يبقى ما دام الإصبع على الشاشة، تمريرًا كان أو ضغطًا
  var lit = null, unlit = function () { if (lit) lit.classList.remove("touch"); lit = null; };
  box.addEventListener("touchstart", function (e) { unlit(); lit = e.target.closest(".nw-feed .nw-rc"); if (lit) lit.classList.add("touch"); }, { passive: true });
  box.addEventListener("touchend", unlit, { passive: true });
  box.addEventListener("touchcancel", unlit, { passive: true });
  box.addEventListener("change", function (e) { var f = e.target.dataset.f; if (f) { pick[f] = e.target.value; shown = 10; keep = 0; paint(); } });
  box.addEventListener("input", function (e) {
    if (e.target.id !== "nwQ") return;
    find = e.target.value; shown = 10; box.querySelector("#nwR").innerHTML = results(data.done || []);
  });
  return {
    story: openStory,
    open: function () { shownAt = ""; depth = 0; data = {}; pick = { plan: "", who: "" }; find = ""; finding = false; shown = 10; keep = 0; paint(); },
    show: paint,
    // بطاقات المواعيد لخانة «مواعيد»؛ الدعوة التي تنتظر الرد موجودة في القائمة فلا تتكرر
    upcoming: async function () {
      var L = (await events()).filter(function (e) { return !(e.invite && e.rsvp === "pending"); });
      return L.length ? '<div class="nw-grid">' + L.map(eventCard).join("") + "</div>" : '<div class="empty">' + EMPTY.next + "</div>";
    },
    auto: async function () {
      var w = at(), old = data;
      if (finding || closeStory) return;
      data = {};
      if (box.hidden || w.id || w.person) return;
      try { var L = await LOAD[w.tab](); data[w.tab] = L; keep = scrollY; await paint(); } catch (e) { data = old; }
    },
    refresh: function () { data = {}; return paint(); }
  };
};
