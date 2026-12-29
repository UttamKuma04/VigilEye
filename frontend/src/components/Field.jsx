import { Text, TextField } from "@radix-ui/themes";

export function FieldLabel({ htmlFor, id, children }) {
  return (
    <Text as={htmlFor ? "label" : "div"} htmlFor={htmlFor} id={id} weight="medium" mb="2" style={{ display: "block" }}>
      {children}
    </Text>
  );
}

/** A label and a text box, for the sign-in and sign-up forms. */
export default function Field({ id, label, value, onChange, ...rest }) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <TextField.Root id={id} size="3" value={value} onChange={(e) => onChange(e.target.value)} required {...rest} />
    </div>
  );
}
