import { FAQ } from '../content';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';

export default function Faq() {
  return (
    <Accordion multiple>
      {FAQ.map(({ q, a }) => (
        <AccordionItem key={q} value={q}>
          <AccordionTrigger>{q}</AccordionTrigger>
          <AccordionContent keepMounted>{a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
