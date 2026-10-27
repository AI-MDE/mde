import { useEffect, useState } from "react";

type Employee = { id: number; name: string; department_id: number; salary_cents: number; version: number };

export function EmployeePage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/employees", { credentials: "same-origin" })
      .then(async response => {
        if (!response.ok) throw new Error(`Employees request failed: ${response.status}`);
        return response.json() as Promise<Employee[]>;
      })
      .then(setEmployees)
      .catch(e => setError(String(e)));
  }, []);
  return <main>
    <h1>Employees</h1>
    {error && <p role="alert">{error}</p>}
    <table><thead><tr><th>Name</th><th>Department</th><th>Salary</th></tr></thead>
    <tbody>{employees.map(e => <tr key={e.id}><td>{e.name}</td><td>{e.department_id}</td><td>{(e.salary_cents / 100).toFixed(2)}</td></tr>)}</tbody></table>
  </main>;
}
