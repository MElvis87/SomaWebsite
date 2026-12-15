from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
fontroot=Path(r'C:\Windows\Fonts')
pdfmetrics.registerFont(TTFont('Soma',str(fontroot/'segoeui.ttf')))
pdfmetrics.registerFont(TTFont('SomaBold',str(fontroot/'segoeuib.ttf')))
pdfmetrics.registerFontFamily('Soma',normal='Soma',bold='SomaBold',italic='Soma',boldItalic='SomaBold')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleS',fontName='SomaBold',fontSize=23,leading=28,textColor=colors.HexColor('#10234b'),spaceAfter=15))
styles.add(ParagraphStyle(name='HeadS',fontName='SomaBold',fontSize=12,leading=16,textColor=colors.HexColor('#0a6c76'),spaceBefore=13,spaceAfter=7))
styles.add(ParagraphStyle(name='BodyS',fontName='Soma',fontSize=10.2,leading=14.6,textColor=colors.HexColor('#233247'),spaceAfter=8))
styles.add(ParagraphStyle(name='SmallS',fontName='Soma',fontSize=8.8,leading=12.4,textColor=colors.HexColor('#526174'),spaceAfter=7))
styles.add(ParagraphStyle(name='ReplyS',fontName='Soma',fontSize=10.3,leading=14.6,textColor=colors.HexColor('#18283d'),spaceAfter=9))
story=[]
def para(s,style='BodyS'):story.append(Paragraph(s,styles[style]))
def title(s):para(s,'TitleS')
def head(s):para(s,'HeadS')
def bullet(s):para('• '+s)
def page():story.append(PageBreak())
def link(url,label):return '<a href="'+url+'" color="#145b9d">'+label+'</a>'

title('Soma: Google verification reply')
para('Review and prepared response | 14 December 2026 | Africa/Kampala','SmallS')
para('<b>Result:</b> One application AI integration was found: Cloudflare Workers AI, using the Google-authored, Cloudflare-hosted model <b>@cf/google/gemma-4-26b-a4b-it</b>. The review found no direct OpenAI, Anthropic or Gemini API, AI aggregator, model-training job or AI Gateway configuration.')
head('Plan assessment')
para('The supplied Workers &amp; Pages screenshot shows a 100,000 requests/day allowance and an Upgrade button. This is strong evidence of <b>Workers Free</b>, consistent with Cloudflare\'s published limits [4]. Workers AI has a separate free allocation [5]. Billing details and live account settings were not independently accessed; the reply states the screenshot basis explicitly.')
head('What was checked and improved')
bullet('<b>Source review:</b> AI call sites, Gmail delivery, backend routes, dependencies and Wrangler configuration. Local environment variable names were inspected without printing their values. No additional AI provider was found within that scope.')
bullet('<b>Privacy disclosure:</b> added the provider/model, inference inputs, hosted-vs-offline distinction, no configured aggregator, Gmail separation, and Cloudflare policy/retention qualifications.')
bullet('<b>Application safeguards:</b> limited the AI runtime view to AI-related bindings; added rejection of recognizable Google credentials/account-link tokens in chat/history and retrieved model context.')
bullet('<b>Validation:</b> syntax checks, all <b>170 tests</b>, public-only build and whitespace checks passed. Tests verify secret rejection and that unknown request fields/user identifiers are absent from AI payloads.')
head('Important boundaries')
para('Gmail and AI still run in the same application/Worker. This is application-level data-flow separation, not separate infrastructure or an independent security certification. The assistant has no Gmail tools. A learner can type arbitrary text, so no pattern filter can guarantee exclusion of every sensitive passage.')
para('<b>Before sending the reply:</b> deploy the changes and verify the live privacy page shows the 14 December 2026 revision. The following two pages contain a single reply to copy into the existing email thread. No email was sent and no deployment or plan change was performed.','SmallS')
page()
title('Reply to Google - part 1 of 2')
para('Copy this page and the next page as one email reply after deployment.','SmallS')
reply=Path('output/pdf/Soma-Google-Verification-Reply.txt').read_text(encoding='utf-8')
first,second=reply.split('3. AI data handling and safeguards\n',1)
for block in first.strip().split('\n\n'):
 lines=block.splitlines()
 if lines[0][0:2] in ['1.','2.']:head(escape(lines[0]));lines=lines[1:]
 if lines:para('<br/>'.join(escape(x) for x in lines),'ReplyS')
para('Continues on the next page.','SmallS')
page()
title('Reply to Google - part 2 of 2')
for block in ('3. AI data handling and safeguards\n'+second).strip().split('\n\n'):
 lines=block.splitlines()
 if lines[0][0:2] in ['3.','4.']:head(escape(lines[0]));lines=lines[1:]
 if lines:para('<br/>'.join(escape(x) for x in lines),'ReplyS')
page()
title('Evidence and completion steps')
head('Source-to-claim map')
rows=[['Evidence','What it establishes'],['lib/soma-assistant.mjs','Fixed model, bounded chat, public-context retrieval, AI binding/direct REST call; no mail tools.'],['lib/soma-identity.mjs','Separate OAuth refresh and Gmail messages/send path; server-created account emails.'],['wrangler.toml','AI binding for Pages production configuration; it does not prove the currently deployed commit.'],['functions/api/[[path]].js; server.js','Authenticated guide route and separate account/security handlers.'],['privacy.html','New #soma-guide-data disclosure and existing #google-data Limited Use section.'],['tests/assistant.test.mjs','Rejection and canary checks, with no real mailbox access or real AI inference used.']]
table=Table([[Paragraph(escape(c),styles['SmallS']) for c in row] for row in rows],colWidths=[158,333],hAlign='LEFT')
table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#eaf1f6')),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),5),('LINEBELOW',(0,0),(-1,-1),.4,colors.HexColor('#dce4eb'))]))
story.append(table)
head('Complete before replying')
for s in ['1. Commit/push through the established deployment workflow; wait for a successful Cloudflare Pages deployment.','2. Check https://www.somaorbit.com/privacy#soma-guide-data on the live site. This review could not independently fetch the live policy, so the new wording is confirmed locally only.','3. Confirm the screenshot belongs to the current production account. If billing shows a different Workers tier, update that sentence before sending.','4. Reply in the existing verification thread. Do not include secrets or unredacted account screenshots. A new video is conditional, not automatically required by the received email.']:para(escape(s),'SmallS')
head('References reviewed on 14 December 2026')
refs=[('Google Workspace user data and developer policy','https://developers.google.com/workspace/workspace-api-user-data-developer-policy'),('Workers AI data usage and exceptions','https://developers.cloudflare.com/workers-ai/platform/data-usage/'),('Configured Cloudflare-hosted Gemma model','https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/'),('Workers Free vs Paid account limits','https://developers.cloudflare.com/workers/platform/limits/'),('Workers AI daily allocation and pricing','https://developers.cloudflare.com/workers-ai/platform/pricing/')]
for i,(label,url) in enumerate(refs,1):para('['+str(i)+'] '+link(url,label),'SmallS')
para('Primary request: user-supplied redacted email, "[Action Needed] OAuth Verification Request Acknowledgement", 14 December 2026. Reviewed from its visible rendered page; covered content was not extracted. The user-supplied dashboard screenshot supports the plan inference. No original private attachment is embedded in this report.','SmallS')

def decorate(canvas,doc):
 w,h=A4;canvas.saveState();canvas.setFillColor(colors.HexColor('#10234b'));canvas.rect(0,h-16,w,16,fill=1,stroke=0)
 canvas.setFont('SomaBold',8);canvas.setFillColor(colors.HexColor('#526174'));canvas.drawString(52,h-38,'SOMA / GOOGLE OAUTH VERIFICATION')
 canvas.setStrokeColor(colors.HexColor('#dce4eb'));canvas.line(52,45,w-52,45)
 canvas.setFont('Soma',8);canvas.drawString(52,30,'Prepared 14 Dec 2026 | Evidence-based draft; deployment remains pending')
 canvas.drawRightString(w-52,30,str(doc.page));canvas.restoreState()
path=Path('output/pdf/Soma-Google-Verification-Reply.pdf')
doc=SimpleDocTemplate(str(path),pagesize=A4,rightMargin=52,leftMargin=52,topMargin=65,bottomMargin=58,title='Soma Google OAuth Verification - Review and Reply',author='Soma',subject='AI integration inventory, Gmail separation, verification reply and evidence')
doc.build(story,onFirstPage=decorate,onLaterPages=decorate)
from pypdf import PdfReader
reader=PdfReader(path)
print('PDF pages:',len(reader.pages))
for i,p in enumerate(reader.pages):print(i+1,len(p.extract_text()),p.extract_text()[:60].replace('\n',' '))
