import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

type TipoRegistro = 'instituicao' | 'gestor' | 'aluno'

type CorpoRequisicao = {
  tipo?: TipoRegistro
  id?: number
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  })
}

async function authUserIdPorEmail(
  admin: SupabaseClient,
  email: string
): Promise<string | null> {
  const alvo = email.trim().toLowerCase()
  let page = 1

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })

    if (error) {
      return null
    }

    const usuarios = data?.users ?? []
    const encontrado = usuarios.find(
      (usuario) => usuario.email?.toLowerCase() === alvo
    )

    if (encontrado) {
      return encontrado.id
    }

    if (usuarios.length < 1000) {
      return null
    }

    page += 1
  }
}

async function removerDoAuth(admin: SupabaseClient, emails: string[]) {
  const falhas: string[] = []

  for (const email of emails) {
    try {
      const userId = await authUserIdPorEmail(admin, email)

      if (!userId) {
        continue
      }

      const { error } = await admin.auth.admin.deleteUser(userId)

      if (error) {
        falhas.push(email)
      }
    } catch {
      falhas.push(email)
    }
  }

  return falhas
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return json({ ok: false, message: 'Método não permitido.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ ok: false, message: 'Configuração ausente.' }, 500)
  }

  const authHeader = req.headers.get('Authorization') ?? ''
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
  } = await userClient.auth.getUser()

  if (!user?.email) {
    return json({ ok: false, message: 'Não autenticado.' }, 401)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey)

  const { data: adminRow } = await admin
    .from('admin_maragames')
    .select('id')
    .ilike('email', user.email)
    .eq('ativo', true)
    .maybeSingle()

  if (!adminRow) {
    return json(
      { ok: false, message: 'Apenas administradores podem remover registros.' },
      403
    )
  }

  let corpo: CorpoRequisicao

  try {
    corpo = await req.json()
  } catch {
    return json({ ok: false, message: 'Requisição inválida.' })
  }

  const { tipo, id } = corpo

  if (!tipo || !['instituicao', 'gestor', 'aluno'].includes(tipo)) {
    return json({ ok: false, message: 'Tipo de registro inválido.' })
  }

  if (typeof id !== 'number' || !Number.isFinite(id)) {
    return json({ ok: false, message: 'Registro inválido.' })
  }

  let emails: string[] = []

  if (tipo === 'instituicao') {
    const [alunosResult, gestoresResult] = await Promise.all([
      admin.from('aluno_instituicao').select('email').eq('instituicao_id', id),
      admin.from('gestor_instituicao').select('email').eq('instituicao_id', id),
    ])

    if (alunosResult.error || gestoresResult.error) {
      return json({ ok: false, message: 'Não foi possível consultar os vínculos.' })
    }

    emails = [...(alunosResult.data ?? []), ...(gestoresResult.data ?? [])].map(
      (registro) => registro.email as string
    )

    const { error } = await admin.from('instituicao').delete().eq('id', id)

    if (error) {
      return json({ ok: false, message: 'Não foi possível remover a instituição.' })
    }
  } else if (tipo === 'gestor') {
    const { data, error: buscaError } = await admin
      .from('gestor_instituicao')
      .select('email')
      .eq('id', id)
      .maybeSingle()

    if (buscaError) {
      return json({ ok: false, message: 'Não foi possível consultar o gestor.' })
    }

    if (data?.email) {
      emails = [data.email as string]
    }

    const { error } = await admin.from('gestor_instituicao').delete().eq('id', id)

    if (error) {
      return json({ ok: false, message: 'Não foi possível remover o gestor.' })
    }
  } else {
    const { data, error: buscaError } = await admin
      .from('aluno_instituicao')
      .select('email')
      .eq('id', id)
      .maybeSingle()

    if (buscaError) {
      return json({ ok: false, message: 'Não foi possível consultar o aluno.' })
    }

    if (data?.email) {
      emails = [data.email as string]
    }

    const { error } = await admin.from('aluno_instituicao').delete().eq('id', id)

    if (error) {
      return json({ ok: false, message: 'Não foi possível remover o aluno.' })
    }
  }

  const falhasAuth = await removerDoAuth(admin, emails)

  if (falhasAuth.length > 0) {
    console.warn('Falha ao remover do Auth:', falhasAuth)
  }

  return json({ ok: true })
})
