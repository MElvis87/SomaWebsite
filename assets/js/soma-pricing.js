(function(){
 'use strict';
 var toggle=document.querySelector('.soma-billing-toggle');if(!toggle)return;
 toggle.addEventListener('click',function(event){
  var button=event.target.closest('[data-billing]');if(!button)return;
  var yearly=button.dataset.billing==='yearly';
  toggle.querySelectorAll('button').forEach(function(item){item.setAttribute('aria-pressed',String(item===button));});
  document.querySelectorAll('[data-monthly-price]').forEach(function(price){price.textContent=yearly?price.dataset.yearlyPrice:price.dataset.monthlyPrice;});
  document.querySelectorAll('[data-monthly-caption]').forEach(function(caption){caption.textContent=yearly?caption.dataset.yearlyCaption:caption.dataset.monthlyCaption;});
  document.querySelectorAll('[data-price-period]').forEach(function(period){period.textContent=yearly?'/ year':'/ month';});
  document.querySelectorAll('[data-pricing-plan]').forEach(function(link){link.href='payment.html?plan='+link.dataset.pricingPlan+(yearly?'-yearly':'-monthly');});
 });
}());
