/* Local practice only: answers are not sent to a server or used for grades. */
(function () {
  'use strict';
  function questions(form) { return Array.from(form.querySelectorAll('.soma-quiz-question')); }
  document.addEventListener('submit', function (event) {
    var form=event.target;
    if (!form.matches('.soma-lesson-quiz')) return;
    event.preventDefault();
    var items=questions(form), result=form.querySelector('.soma-quiz-result');
    if (items.some(function(item){return !item.querySelector('input:checked');})) {
      result.textContent='Choose an answer for each question before checking.';
      var missing=items.find(function(item){return !item.querySelector('input:checked');});
      missing.querySelector('input').focus(); return;
    }
    var score=0;
    items.forEach(function(item){
      var chosen=item.querySelector('input:checked');
      var correct=chosen.value===item.getAttribute('data-answer');
      if (correct) score++;
      item.setAttribute('data-result',correct?'correct':'review');
      item.querySelector('.soma-quiz-feedback').hidden=false;
      var answer=item.querySelector('input[value="'+item.getAttribute('data-answer')+'"]');
      item.querySelectorAll('.soma-quiz-option').forEach(function(option){option.removeAttribute('data-correct');option.removeAttribute('data-incorrect');});
      answer.closest('label').setAttribute('data-correct','true');
      if (!correct) chosen.closest('label').setAttribute('data-incorrect','true');
    });
    result.textContent=score+' of '+items.length+' correct. '+(score===items.length?'Well done—use the application task to explain your reasoning.':'Review the highlighted answers and explanations, then try again.');
  });
  document.addEventListener('change',function(event){
    var form=event.target.closest('.soma-lesson-quiz');
    if (form) clearFeedback(form);
  });
  document.addEventListener('reset',function(event){
    if (event.target.matches('.soma-lesson-quiz')) clearFeedback(event.target);
  });
  function clearFeedback(form) {
    questions(form).forEach(function(item){
      item.removeAttribute('data-result');
      item.querySelector('.soma-quiz-feedback').hidden=true;
      item.querySelectorAll('.soma-quiz-option').forEach(function(option){option.removeAttribute('data-correct');option.removeAttribute('data-incorrect');});
    });
    form.querySelector('.soma-quiz-result').textContent='';
  }
}());
