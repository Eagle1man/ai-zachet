/* Дифференцированный зачёт: логика страницы. Без библиотек. */
(function () {
  'use strict';

  var DATA = window.EXAM_DATA || null;
  var STORAGE_KEY = 'ai-exam-state-v1';

  var state = {
    fio: '',
    group: '',
    track: '',
    answers: {},
    startedAt: null,
    remaining: null,
    checked: false,
    result: null
  };

  var timerId = null;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function normalize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^\wа-я\s]+/gi, ' ')
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function countMatches(text, keys) {
    var t = normalize(text);
    if (!t) return 0;
    var seen = 0;
    (keys || []).forEach(function (key) {
      var k = normalize(key);
      if (k && t.indexOf(k) !== -1) seen++;
    });
    return seen;
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* приватный режим */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        state = Object.assign(state, saved);
        state.answers = saved.answers || {};
      }
    } catch (e) { /* игнорируем повреждённое состояние */ }
  }

  function allQuestions() {
    var list = [];
    (DATA.partA || []).forEach(function (q) { list.push(q); });
    var trackCases = (DATA.partB && DATA.partB[state.track]) || [];
    trackCases.forEach(function (c) {
      (c.questions || []).forEach(function (q, i) {
        list.push({ id: c.id + '-q' + (i + 1), points: q.points, caseQ: q });
      });
    });
    return list;
  }

  function totalQuestions() {
    var n = (DATA.partA || []).length;
    var trackCases = (DATA.partB && DATA.partB[state.track]) || [];
    trackCases.forEach(function (c) { n += (c.questions || []).length; });
    n += (DATA.partC && DATA.partC.tasks ? DATA.partC.tasks.length : 0);
    return n;
  }

  function answeredCount() {
    var n = 0;
    allQuestions().forEach(function (q) {
      var v = state.answers[q.id];
      if (v != null && String(v).trim() !== '') n++;
    });
    if (DATA.partC) {
      (DATA.partC.tasks || []).forEach(function (t) {
        var v = state.answers[t.id];
        if (v != null && String(v).trim() !== '') n++;
      });
    }
    return n;
  }

  function formatTime(sec) {
    if (sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function startTimer() {
    stopTimer();
    if (!state.startedAt) state.startedAt = Date.now();
    if (state.remaining == null) state.remaining = (DATA.meta.duration_min || 90) * 60;
    tick();
    timerId = setInterval(tick, 1000);
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function tick() {
    var el = $('timer');
    if (!el) return;
    el.textContent = formatTime(state.remaining);
    el.classList.toggle('warn', state.remaining <= 600);
    if (state.remaining <= 0) {
      stopTimer();
      el.textContent = '00:00';
      el.classList.add('warn');
      return;
    }
    state.remaining--;
    if (state.remaining % 5 === 0) save();
  }

  function updateProgress() {
    var total = totalQuestions();
    var done = answeredCount();
    var pct = total ? Math.round(done / total * 100) : 0;
    var fill = $('progressFill');
    var text = $('progressText');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = 'Отвечено: ' + done + ' из ' + total;
  }

  function setAnswer(id, value) {
    state.answers[id] = value;
    save();
    updateProgress();
  }

  function renderStart() {
    $('progressWrap').hidden = true;
    var app = $('app');
    app.innerHTML =
      '<section class="card">' +
        '<h2>Перед началом</h2>' +
        '<p class="section-lead">Зачёт письменный, 90 минут, максимум 100 баллов. ' +
        'Часть A — 16 коротких вопросов по всем разделам курса. Часть B — два кейса: один юридический и один психологический. ' +
        'Часть C — практическое задание про промпт и проверку ответа ИИ.</p>' +
        '<div class="field"><label for="fio">Фамилия, имя, отчество</label>' +
          '<input id="fio" autocomplete="name" placeholder="Иванов Иван Иванович" value="' + esc(state.fio) + '"></div>' +
        '<div class="field"><label for="group">Группа</label>' +
          '<input id="group" autocomplete="organization" placeholder="Ю-21 / П-21" value="' + esc(state.group) + '"></div>' +
        '<div class="field"><label>Направление</label>' +
          '<select id="track">' +
            '<option value="">Выберите направление</option>' +
            '<option value="legal"' + (state.track === 'legal' ? ' selected' : '') + '>Юристы</option>' +
            '<option value="psy"' + (state.track === 'psy' ? ' selected' : '') + '>Психологи</option>' +
          '</select></div>' +
        '<div class="note">Можно пользоваться конспектом. Нельзя пользоваться нейросетями и чужими ответами: ' +
        'работа должна быть вашей. Ответы сохраняются в этом браузере — перед закрытием скачайте файл результата.</div>' +
        '<div class="actions"><button class="btn btn-primary" id="startBtn">Начать зачёт</button></div>' +
      '</section>';

    $('startBtn').addEventListener('click', function () {
      var fio = $('fio').value.trim();
      var group = $('group').value.trim();
      var track = $('track').value;
      if (fio.split(/\s+/).length < 2) { alert('Укажите фамилию и имя.'); return; }
      if (!group) { alert('Укажите группу.'); return; }
      if (!track) { alert('Выберите направление.'); return; }
      state.fio = fio;
      state.group = group;
      state.track = track;
      state.startedAt = Date.now();
      state.remaining = (DATA.meta.duration_min || 90) * 60;
      state.checked = false;
      state.result = null;
      save();
      renderExam();
      startTimer();
    });
  }

  function renderQuestion(q, index) {
    var value = state.answers[q.id] || '';
    var html = '<div class="q" data-qid="' + esc(q.id) + '">' +
      '<div class="q-head"><span class="q-num">' + (index + 1) + '.</span>' +
      '<p class="q-text">' + esc(q.text) + '</p></div>' +
      '<div class="q-meta">' + (q.points || 0) + ' балла · раздел: ' + esc(q.section || '') + '</div>';

    if (q.type === 'single') {
      html += '<div class="options">';
      (q.options || []).forEach(function (opt) {
        var letter = String(opt).charAt(0);
        html += '<label class="opt' + (value === letter ? ' checked' : '') + '">' +
          '<input type="radio" name="' + esc(q.id) + '" value="' + esc(letter) + '"' +
          (value === letter ? ' checked' : '') + '> <span>' + esc(opt) + '</span></label>';
      });
      html += '</div>';
    } else {
      html += '<div class="short-answer"><textarea data-input="' + esc(q.id) + '" ' +
        'placeholder="Ответьте 1–2 предложениями">' + esc(value) + '</textarea></div>';
    }
    html += '<div class="feedback" data-feedback="' + esc(q.id) + '"></div></div>';
    return html;
  }

  function renderCase(c, idx) {
    var html = '<div class="case" data-case="' + esc(c.id) + '">' +
      '<h3>Кейс B' + idx + '. ' + esc(c.title) + '</h3>' +
      '<div class="case-situation">' + esc(c.situation) + '</div>';
    (c.questions || []).forEach(function (q, i) {
      var qid = c.id + '-q' + (i + 1);
      var value = state.answers[qid] || '';
      html += '<div class="case-q" data-qid="' + esc(qid) + '">' +
        '<p>' + (i + 1) + '. ' + esc(q.text) + ' <span class="q-meta" style="margin:0">(' + q.points + ' б.)</span></p>' +
        '<textarea data-input="' + esc(qid) + '" placeholder="Ответьте по существу, 2–4 предложения">' + esc(value) + '</textarea>' +
        '<div class="feedback" data-feedback="' + esc(qid) + '"></div></div>';
    });
    html += '</div>';
    return html;
  }

  function renderPartC() {
    var c = DATA.partC;
    var html = '<div class="case" data-case="partC">' +
      '<h3>' + esc(c.title) + '</h3><p>' + esc(c.intro) + '</p>';
    (c.tasks || []).forEach(function (t) {
      var value = state.answers[t.id] || '';
      html += '<div class="case-q" data-qid="' + esc(t.id) + '">' +
        '<p><strong>' + esc(t.label) + '.</strong> ' + esc(t.text) + ' <span class="q-meta" style="margin:0">(' + t.points + ' б.)</span></p>' +
        '<textarea data-input="' + esc(t.id) + '" placeholder="Ваш ответ"></textarea>' +
        '<div class="feedback" data-feedback="' + esc(t.id) + '"></div></div>';
    });
    html += '</div>';
    return html;
  }

  function renderExam() {
    var app = $('app');
    var trackName = state.track === 'legal' ? 'юридический' : 'психологический';
    var html = '<section class="card">' +
      '<h2>Часть A. Короткие вопросы</h2>' +
      '<p class="section-lead">16 вопросов по всем восьми разделам курса. За каждый — 2 балла.</p>';
    (DATA.partA || []).forEach(function (q, i) { html += renderQuestion(q, i); });
    html += '</section>';

    html += '<section class="card"><h2>Часть B. Кейсы</h2>' +
      '<p class="section-lead">Вы выбрали ' + trackName + ' трек. Разберите два кейса, по 20 баллов каждый.</p>';
    var cases = (DATA.partB && DATA.partB[state.track]) || [];
    cases.forEach(function (c, i) { html += renderCase(c, i + 1); });
    html += '</section>';

    html += '<section class="card"><h2>Часть C. Практическое задание</h2>';
    html += renderPartC();
    html += '</section>';

    html += '<section class="card"><div class="actions">' +
      '<button class="btn btn-primary" id="checkBtn">Проверить и получить оценку</button>' +
      '<button class="btn btn-ghost" id="saveBtn">Скачать черновик</button>' +
      '</div><div class="note">Проверка автоматическая по ключевым элементам ответа. ' +
      'Преподаватель может уточнить баллы за развёрнутые ответы.</div></section>';

    html += '<section class="result" id="resultBox"></section>';

    app.innerHTML = html;
    $('progressWrap').hidden = false;
    updateProgress();

    app.querySelectorAll('input[type=radio]').forEach(function (input) {
      input.addEventListener('change', function () {
        var qid = input.name;
        setAnswer(qid, input.value);
        var wrap = input.closest('.options');
        if (wrap) {
          wrap.querySelectorAll('.opt').forEach(function (o) { o.classList.remove('checked'); });
        }
        input.closest('.opt').classList.add('checked');
      });
    });

    app.querySelectorAll('textarea[data-input]').forEach(function (ta) {
      ta.value = state.answers[ta.getAttribute('data-input')] || '';
      ta.addEventListener('input', function () {
        setAnswer(ta.getAttribute('data-input'), ta.value);
      });
    });

    $('checkBtn').addEventListener('click', function () {
      var done = answeredCount();
      var total = totalQuestions();
      if (done < total && !confirm('Отвечено ' + done + ' из ' + total + '. Проверить сейчас?')) return;
      var result = gradeAll();
      state.checked = true;
      state.result = result;
      save();
      renderResult(result);
    });

    $('saveBtn').addEventListener('click', downloadDraft);
  }

  function gradeAll() {
    var a = 0, aMax = 0;
    var details = [];

    (DATA.partA || []).forEach(function (q) {
      aMax += q.points;
      var given = state.answers[q.id] || '';
      var earned = 0;
      var ok = false;
      if (q.type === 'single') {
        ok = String(given).trim().toUpperCase() === String(q.answer).toUpperCase();
        earned = ok ? q.points : 0;
      } else {
        var m = countMatches(given, q.answer_key);
        ok = m >= (q.min_matches || 1);
        earned = ok ? q.points : (m >= 1 ? Math.max(1, q.points - 1) : 0);
      }
      a += earned;
      details.push({ id: q.id, ok: ok, earned: earned, max: q.points, explain: q.explain, answer: q.answer });
    });

    var b = 0, bMax = 0;
    var cases = (DATA.partB && DATA.partB[state.track]) || [];
    cases.forEach(function (c) {
      (c.questions || []).forEach(function (q, i) {
        bMax += q.points;
        var qid = c.id + '-q' + (i + 1);
        var m = countMatches(state.answers[qid], q.key);
        var earned = m >= 2 ? q.points : (m === 1 ? Math.round(q.points * 0.6) : 0);
        b += earned;
        details.push({ id: qid, ok: earned === q.points, earned: earned, max: q.points, explain: q.rubric, answer: null });
      });
    });

    var c = 0, cMax = 0;
    if (DATA.partC) {
      (DATA.partC.tasks || []).forEach(function (t) {
        cMax += t.points;
        var text = state.answers[t.id] || '';
        var earned = 0;
        if (t.id === 'c1') {
          ['role', 'data', 'rule', 'format'].forEach(function (group) {
            if (countMatches(text, t.hints[group]) >= 1) earned += 3;
          });
        } else if (t.id === 'c2') {
          if (countMatches(text, t.hints.problem) >= 1) earned += 4;
          if (countMatches(text, t.hints.check) >= 1) earned += 4;
        } else if (t.id === 'c3') {
          if (countMatches(text, t.hints.bot) >= 1) earned += 4;
          if (countMatches(text, t.hints.human) >= 1) earned += 4;
        }
        c += earned;
        details.push({ id: t.id, ok: earned === t.points, earned: earned, max: t.points, explain: t.explain, answer: null });
      });
    }

    var total = a + b + c;
    var max = aMax + bMax + cMax;
    var pct = max ? Math.round(total / max * 100) : 0;
    var grade = pct >= 90 ? 'отлично' : pct >= 75 ? 'хорошо' : pct >= 60 ? 'удовлетворительно' : 'неудовлетворительно';
    return { a: a, aMax: aMax, b: b, bMax: bMax, c: c, cMax: cMax, total: total, max: max, pct: pct, grade: grade, details: details };
  }

  function renderResult(r) {
    var box = $('resultBox');
    if (!box) return;
    var gradeClass = r.pct >= 90 ? 'excellent' : (r.pct >= 60 ? '' : 'bad');
    var html = '<div class="result-top">' +
      '<div class="big-score">' + r.total + '<small> / ' + r.max + '</small></div>' +
      '<div class="grade ' + gradeClass + '">' + esc(r.grade) + '</div>' +
      '<div style="color:#5b6b7f">' + r.pct + '% · ' + esc(state.fio) + ' · ' + esc(state.group) + '</div>' +
      '</div>' +
      '<table class="breakdown"><thead><tr><th>Часть</th><th>Баллы</th><th>Максимум</th></tr></thead><tbody>' +
      '<tr><td>A. Короткие вопросы</td><td>' + r.a + '</td><td>' + r.aMax + '</td></tr>' +
      '<tr><td>B. Кейсы</td><td>' + r.b + '</td><td>' + r.bMax + '</td></tr>' +
      '<tr><td>C. Практическое задание</td><td>' + r.c + '</td><td>' + r.cMax + '</td></tr>' +
      '<tr><td><strong>Итого</strong></td><td><strong>' + r.total + '</strong></td><td><strong>' + r.max + '</strong></td></tr>' +
      '</tbody></table>' +
      '<div class="note">Оценка предварительная: преподаватель проверяет развёрнутые ответы и подтверждает итог. ' +
      'Скачайте файл результата и прикрепите его в ЭИОС или отправьте преподавателю.</div>' +
      '<div class="actions">' +
        '<button class="btn btn-primary" id="downloadBtn">Скачать результат</button>' +
        '<button class="btn btn-ghost" id="printBtn">Распечатать</button>' +
        '<button class="btn btn-ghost" id="mailBtn">Отправить письмом</button>' +
        '<button class="btn btn-ghost" id="retryBtn">Исправить ответы</button>' +
      '</div>';

    box.innerHTML = html;
    box.classList.add('show');
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });

    $('downloadBtn').addEventListener('click', function () { downloadResult(r); });
    $('printBtn').addEventListener('click', function () { window.print(); });
    $('mailBtn').addEventListener('click', function () { sendMail(r); });
    $('retryBtn').addEventListener('click', function () { box.classList.remove('show'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  function collectPayload(r) {
    return {
      fio: state.fio,
      group: state.group,
      track: state.track === 'legal' ? 'Юристы' : 'Психологи',
      startedAt: state.startedAt ? new Date(state.startedAt).toISOString() : null,
      finishedAt: new Date().toISOString(),
      result: r,
      answers: state.answers
    };
  }

  function downloadFile(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function safeName() {
    return (state.fio || 'student').replace(/[^\wа-яА-Я\- ]+/g, '').replace(/\s+/g, '_') + '_' + (state.group || '').replace(/[^\wа-яА-Я\- ]+/g, '');
  }

  function downloadResult(r) {
    downloadFile(safeName() + '_зачёт.json', JSON.stringify(collectPayload(r), null, 2), 'application/json;charset=utf-8');
  }

  function downloadDraft() {
    downloadFile(safeName() + '_черновик.json', JSON.stringify({ fio: state.fio, group: state.group, track: state.track, answers: state.answers }, null, 2), 'application/json;charset=utf-8');
  }

  function sendMail(r) {
    var subject = 'Зачёт по ИИ — ' + state.fio + ' — ' + state.group;
    var body = 'ФИО: ' + state.fio + '\nГруппа: ' + state.group + '\nНаправление: ' + (state.track === 'legal' ? 'Юристы' : 'Психологи') +
      '\nБаллы: ' + r.total + ' из ' + r.max + ' (' + r.pct + '%)\nОценка: ' + r.grade +
      '\n\nФайл с ответами прикреплён к письму (скачайте его кнопкой «Скачать результат»).';
    window.location.href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function init() {
    if (!DATA) {
      $('app').innerHTML = '<section class="card"><h2>Не удалось загрузить задания</h2>' +
        '<p>Обновите страницу. Если ошибка повторяется, сообщите преподавателю.</p></section>';
      return;
    }
    load();
    $('org').textContent = DATA.meta.org;
    $('title').textContent = DATA.meta.title;
    $('subtitle').textContent = DATA.meta.subtitle + ' · ' + DATA.meta.audience;

    if (state.fio && state.group && state.track) {
      renderExam();
      if (state.startedAt && state.remaining != null) startTimer();
    } else {
      renderStart();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
