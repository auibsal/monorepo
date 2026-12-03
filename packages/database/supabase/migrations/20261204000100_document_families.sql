-- The document codes (decisions.md, Documents and records): the Library
-- takes the ISAL- codes, and the families FIN (finance), CHP (the Chapter
-- Manual) and AUIB (the AUIB Chapter's Bylaws) beside GOV, EVT, MEM, PTN,
-- MED, ART and EDT. EXB stays for the records already issued with it
-- (ISO 15489-1: records keep their codes), and SAL- for the same reason.
-- Each chapter's Bylaws take its chapter's code (ISAL-<chapter>-01): AUIB
-- is the first; a new chapter's code is added here when it is chartered.
alter table governance.society_documents
  drop constraint society_documents_code_check,
  drop constraint society_documents_code_family;
alter table governance.society_documents
  add constraint society_documents_code_check check (
    code ~ '^I?SAL-(GOV|FIN|CHP|AUIB|EXB|EVT|MEM|PTN|MED|ART|EDT)-\d{2}$'
  );

select private.build_api();
