import { useCallback, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { GestorInstituicao, RemoverResult } from '../../types/User'

const COLUNAS_GESTOR = 'id, instituicao_id, nome, email'

export function useManagersController(instituicaoId?: number | null) {
  const [gestores, setGestores] = useState<GestorInstituicao[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(false)

  const carregarGestores = useCallback(async () => {
    if (!instituicaoId || Number.isNaN(instituicaoId)) {
      setGestores([])
      setErro(false)
      setCarregando(false)
      return
    }

    setCarregando(true)
    setErro(false)

    try {
      const { data, error } = await supabase
        .from('gestor_instituicao')
        .select(COLUNAS_GESTOR)
        .eq('instituicao_id', instituicaoId)
        .order('nome')

      if (error) {
        setGestores([])
        setErro(true)
        return
      }

      setGestores((data ?? []) as GestorInstituicao[])
    } catch {
      setGestores([])
      setErro(true)
    } finally {
      setCarregando(false)
    }
  }, [instituicaoId])

  const removerGestor = useCallback(
    async (gestorId: number): Promise<RemoverResult> => {
      if (!Number.isFinite(gestorId)) {
        return { ok: false, message: 'Gestor inválido.' }
      }

      try {
        const { data, error } = await supabase.functions.invoke('remover-registro', {
          body: { tipo: 'gestor', id: gestorId },
        })

        if (error) {
          return { ok: false, message: 'Não foi possível remover o gestor.' }
        }

        const resultado = data as { ok?: boolean; message?: string } | null

        if (!resultado?.ok) {
          return {
            ok: false,
            message: resultado?.message ?? 'Não foi possível remover o gestor.',
          }
        }

        setGestores((atuais) =>
          atuais.filter((gestor) => gestor.id !== gestorId)
        )

        return { ok: true }
      } catch {
        return {
          ok: false,
          message: 'Não foi possível conectar. Tente novamente.',
        }
      }
    },
    []
  )

  return {
    gestores,
    carregando,
    erro,
    carregarGestores,
    removerGestor,
  }
}
