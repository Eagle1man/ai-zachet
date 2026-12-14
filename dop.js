/* Дополнительное задание: страница без библиотек. */
(function () {
  'use strict';

  var DATA = window.DOP_DATA || null;
  var STORAGE_KEY = 'ai-dop-state-v1';
  var state = { fio: '', group: '', track: '', answers: {}, checked: false, result: null };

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
      .replace(/[^0-9a-zа-я\s\-]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matches(text, stems) {
    var t = normalize(text);
    if (!t) return false;
    for (var i = 0; i < stems.length; i++) {
      if (t.indexOf(normalize(stems[i])) !== -1) return true;
    }
    return false;
  }

  function gradeTask(task) {
    var text = state.answers[task.id] || '';
    var found = [];
    var missing = [];
    task.elements.forEach(function (el) {
      var hit = matches(text, el.stems);
      (hit ? found : missing).push(el.label);
      el.hit = hit;
    });
    return { id: task.id, points: found.length, max: task.points, found: found, missing: missing, text: text };
  }

  function gradeAll() {
    var tasks = DATA.tasks.map(gradeTask);
    var total = tasks.reduce(function (s, t) { return s + t.points; }, 0);
    var bonus = Math.min(DATA.meta.maxBonus, total);
    return { tasks: tasks, total: total, max: DATA.meta.maxPoints, bonus: bonus };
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
        state.fio = saved.fio || '';
        state.group = saved.group || '';
        state.track = saved.track || '';
        state.answers = saved.answers || {};
        state.checked = false;
        state.result = null;
      }
    } catch (e) { /* повреждённое состояние игнорируем */ }
  }

  function filledCount() {
    return DATA.tasks.filter(function (t) {
      return String(state.answers[t.id] || '').trim().length > 30;
    }).length;
  }

  function updateProgress() {
    var done = filledCount();
    var total = DATA.tasks.length;
    $('progressText').textContent = 'Заполнено: ' + done + ' из ' + total;
    $('progressFill').style.width = (total ? Math.round(done / total * 100) : 0) + '%';
  }

  function renderIntro() {
    $('progressWrap').hidden = true;
    var m = DATA.meta;
    var app = $('app');
    app.innerHTML =
      '<section class="card">' +
        '<h2>Зачем это задание</h2>' +
        '<p class="section-lead">' + esc(m.note) + ' Три письменных задания по 5 баллов, максимум ' + m.maxPoints + ' баллов.</p>' +
        '<div class="note" style="margin-top:0"><strong>Как считается прибавка.</strong> К баллу зачёта прибавляется число найденных элементов ответа, но не больше ' + m.maxBonus + ' баллов. ' + esc(m.scale) + '</div>' +
        '<div class="note"><strong>Важно.</strong> Проверка на странице показывает, какие элементы ответа найдены, — это подсказка, а не итог. Окончательный балл ставит преподаватель: он читает ответ целиком и может добавить баллы за то, что автоматика не увидела.</div>' +
        '<div class="field" style="margin-top:18px"><label for="fio">Фамилия, имя, отчество</label>' +
          '<input id="fio" autocomplete="name" placeholder="Иванов Иван Иванович" value="' + esc(state.fio) + '"></div>' +
        '<div class="field"><label for="group">Группа</label>' +
          '<input id="group" autocomplete="organization" placeholder="ЮД-101 / ПД-101" value="' + esc(state.group) + '"></div>' +
        '<div class="field"><label>Направление</label>' +
          '<select id="track">' +
            '<option value="">Выберите направление</option>' +
            '<option value="Юристы"' + (state.track === 'Юристы' ? ' selected' : '') + '>Юристы</option>' +
            '<option value="Психологи"' + (state.track === 'Психологи' ? ' selected' : '') + '>Психологи</option>' +
          '</select></div>' +
        '<div class="note">Можно пользоваться конспектом и первоисточниками. Нельзя пользоваться чужими ответами и нейросетями: текст должен быть ваш, иначе задание не засчитывается.</div>' +
        '<div class="actions"><button class="btn btn-primary" id="startBtn">Перейти к заданиям</button></div>' +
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
      save();
      renderTasks();
    });
  }

  function renderTasks() {
    var app = $('app');
    var html = '<section class="card"><h2>Задания</h2>' +
      '<p class="section-lead">Пишите по существу и конкретно: проверяются смысловые элементы ответа, а не формулировки. Объём каждого ответа — 4–8 предложений или список из 5 пунктов.</p>';

    DATA.tasks.forEach(function (task) {
      var value = state.answers[task.id] || '';
      html += '<div class="q" data-task="' + esc(task.id) + '">' +
        '<div class="q-head"><span class="q-num">' + (DATA.tasks.indexOf(task) + 1) + '.</span>' +
        '<p class="q-text">' + esc(task.label) + '</p></div>' +
        '<div class="case-situation">' + esc(task.situation) + '</div>' +
        '<p style="margin:0 0 8px"><strong>Что нужно сделать.</strong> ' + esc(task.question) + '</p>' +
        '<div class="q-meta">' + task.points + ' баллов · элементов в ответе: ' + task.elements.length + '</div>' +
        '<div class="short-answer"><textarea data-input="' + esc(task.id) + '" placeholder="Ваш ответ">' + esc(value) + '</textarea></div>' +
        '<div class="feedback" data-feedback="' + esc(task.id) + '"></div>' +
      '</div>';
    });

    html += '<div class="actions" style="margin-top:16px">' +
      '<button class="btn btn-primary" id="checkBtn">Проверить и увидеть баллы</button>' +
      '</div>' +
      '<div class="note">Проверка ищет элементы ответа по смыслу, но формулировки могут не совпасть. Итог подтверждает преподаватель.</div>' +
      '</section>' +
      '<section class="result" id="resultBox"></section>';

    app.innerHTML = html;
    $('progressWrap').hidden = false;
    updateProgress();

    app.querySelectorAll('textarea[data-input]').forEach(function (ta) {
      ta.value = state.answers[ta.getAttribute('data-input')] || '';
      ta.addEventListener('input', function () {
        state.answers[ta.getAttribute('data-input')] = ta.value;
        save();
        updateProgress();
      });
    });

    $('checkBtn').addEventListener('click', function () {
      var done = filledCount();
      if (done < DATA.tasks.length && !confirm('Заполнено ' + done + ' из ' + DATA.tasks.length + ' заданий. Проверить сейчас?')) return;
      var result = gradeAll();
      state.checked = true;
      state.result = result;
      save();
      renderResult(result);
    });
  }

  function renderResult(r) {
    var box = $('resultBox');
    if (!box) return;

    var detail = '';
    r.tasks.forEach(function (t, i) {
      var task = DATA.tasks[i];
      detail += '<div class="case" style="margin-bottom:14px"><h3>' + esc(task.label) + ' — ' + t.points + ' из ' + t.max + '</h3>';
      detail += '<div style="font-size:0.92rem;margin-bottom:8px">' + (t.points >= 4 ? 'Ответ раскрыт полно.' : t.points >= 2 ? 'Ответ частичный: часть элементов не названа.' : 'Ответ слишком короткий или не по существу.') + '</div>';
      if (t.found.length) {
        detail += '<div class="note" style="margin-top:8px"><strong>Найдено:</strong> ' + t.found.map(esc).join('; ') + '</div>';
      }
      if (t.missing.length) {
        detail += '<div class="note" style="margin-top:8px"><strong>Не найдено:</strong> ' + t.missing.map(esc).join('; ') + '. Допишите ответ — за каждый элемент начисляется балл.</div>';
      }
      detail += '</div>';
    });

    var bonusText = r.bonus > 0
      ? 'К баллу зачёта прибавится <strong>' + r.bonus + '</strong>.'
      : 'Пока прибавки нет: нужно набрать хотя бы один элемент.';

    box.innerHTML =
      '<div class="result-top">' +
        '<div class="big-score">' + r.total + '<small> / ' + r.max + '</small></div>' +
        '<div class="grade ' + (r.bonus >= 8 ? 'excellent' : '') + '">+' + r.bonus + ' к зачёту</div>' +
        '<div style="color:#5b6b7f">' + esc(state.fio) + ' · ' + esc(state.group) + ' · ' + esc(state.track) + '</div>' +
      '</div>' +
      '<div class="note" style="margin-top:0">' + bonusText + ' Итоговый балл зачёта не может быть больше 100.</div>' +
      detail +
      '<div class="note"><strong>Что делать дальше.</strong> Нажмите «Скачать результат» и пришлите файл преподавателю: в ЭИОС или письмом на ' + esc(DATA.meta.email) + '. Файл содержит ФИО, группу и полный текст ответов — по нему ставится окончательный балл.</div>' +
      '<div class="actions">' +
        '<button class="btn btn-primary" id="downloadBtn">Скачать результат</button>' +
        '<button class="btn btn-ghost" id="mailBtn">Отправить письмом</button>' +
        '<button class="btn btn-ghost" id="copyBtn">Скопировать ответы</button>' +
        '<button class="btn btn-ghost" id="printBtn">Распечатать</button>' +
      '</div>';

    box.classList.add('show');
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('scoreText').textContent = 'Элементов найдено: ' + r.total + ' из ' + r.max;

    $('downloadBtn').addEventListener('click', function () { downloadResult(r); });
    $('mailBtn').addEventListener('click', function () { sendMail(r); });
    $('copyBtn').addEventListener('click', function () { copyAnswers(r); });
    $('printBtn').addEventListener('click', function () { window.print(); });
  }

  function collectText(r) {
    var lines = [
      'Дополнительное задание по ИИ',
      'ФИО: ' + state.fio,
      'Группа: ' + state.group,
      'Направление: ' + state.track,
      'Дата: ' + new Date().toLocaleString('ru-RU'),
      'Найдено элементов: ' + r.total + ' из ' + r.max + ' (прибавка к зачёту: ' + r.bonus + ')',
      ''
    ];
    r.tasks.forEach(function (t, i) {
      lines.push('=== ' + DATA.tasks[i].label + ' ===');
      lines.push(t.text || '(нет ответа)');
      lines.push('Элементы: ' + (t.found.length ? t.found.join('; ') : 'нет'));
      lines.push('');
    });
    return lines.join('\n');
  }

  function collectPayload(r) {
    return {
      type: 'dop-zadanie',
      fio: state.fio,
      group: state.group,
      track: state.track,
      finishedAt: new Date().toISOString(),
      result: {
        total: r.total,
        max: r.max,
        bonus: r.bonus,
        tasks: r.tasks.map(function (t, i) {
          return {
            id: t.id,
            label: DATA.tasks[i].label,
            points: t.points,
            max: t.max,
            found: t.found,
            missing: t.missing,
            text: t.text
          };
        })
      },
      answers: state.answers
    };
  }

  function safeName() {
    return (state.fio || 'student').replace(/[^\wа-яА-Я\- ]+/g, '').replace(/\s+/g, '_') + '_' +
      (state.group || '').replace(/[^\wа-яА-Я\- ]+/g, '');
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

  function downloadResult(r) {
    downloadFile(safeName() + '_доп-задание.json', JSON.stringify(collectPayload(r), null, 2), 'application/json;charset=utf-8');
  }

  function sendMail(r) {
    var subject = 'Доп. задание ИИ — ' + state.fio + ' — ' + state.group;
    var body = 'ФИО: ' + state.fio + '\nГруппа: ' + state.group + '\nНаправление: ' + state.track +
      '\nНайдено элементов: ' + r.total + ' из ' + r.max + '\nПрибавка к зачёту: +' + r.bonus +
      '\n\nФайл результата прикреплён к письму (кнопка «Скачать результат»).';
    window.location.href = 'mailto:' + encodeURIComponent(DATA.meta.email) +
      '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function copyAnswers(r) {
    var text = collectText(r);
    function done() { alert('Ответы скопированы. Вставьте их в поле ответа в ЭИОС или в письмо.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { alert('Не удалось скопировать автоматически. Скачайте файл результата.'); }
      document.body.removeChild(ta);
    }
  }

  function init() {
    if (!DATA || !DATA.tasks) {
      $('app').innerHTML = '<section class="card"><h2>Не удалось загрузить задание</h2><p>Обновите страницу. Если ошибка повторяется, сообщите преподавателю.</p></section>';
      return;
    }
    $('org').textContent = DATA.meta.org;
    $('subtitle').textContent = DATA.meta.course;
    $('bonusBox').textContent = 'до +' + DATA.meta.maxBonus;
    load();
    if (state.fio && state.group && state.track) {
      renderTasks();
    } else {
      renderIntro();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
