import { CustomForm } from "@/formjs";
import { useFormLogicEngine } from "@/formjs/logics/useFormLogicEngine";
import React, { useEffect, useRef, useState } from "react";
// import { CustomForm } from "@/formjs/CustomForm";
// import { useFormLogicEngine } from "@/hooks/useFormLogicEngine";
// import formSchema from "@/formSchemas/sampleForm.json";

export default function FormViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<any>(null);

  useEffect(() => {
    const formInstance = new CustomForm({
      container: containerRef.current!,
    });

    formInstance.importSchema(formSchema);
    setForm(formInstance);

    // if you need attachment uploads or similar:
    // formInstance.registerFileUploadHandler(taskId);

    return () => formInstance.destroy();
  }, []);

  // ✅ Attach your logic engine here
  useFormLogicEngine(form, formSchema);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
//#Usage:
{/* <FormViewer
schema={}
/> */}
