import { useCallback, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'

const COLUNAS_RANKING = 'id, nome, xp, nivel, trilhas_completas'

type AlunoRankingBase = {
  id: number
  nome: string
  xp: number
  nivel: number
  trilhas_completas: number
}

export type AlunoRanking = AlunoRankingBase & {
  rank: number
  trilhasConcluidas: number
}

export function useRankController(instituicaoIdParam?: number | null) {
  const { usuario } = useAuth()
  const [alunos, setAlunos] = useState<AlunoRanking[]>([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState(false)

  const ehAdmin = usuario?.perfil === 'admin'
  const instituicaoId = ehAdmin
    ? instituicaoIdParam ?? null
    : usuario?.instituicaoId ?? null
  const porInstituicao = instituicaoId !== null

  const carregarRanking = useCallback(async () => {
    setCarregando(true)
    setErro(false)

    if (!ehAdmin && instituicaoId === null) {
      setAlunos([])
      setErro(true)
      setCarregando(false)
      return
    }

    try {
      let consulta = supabase.from('aluno_instituicao').select(COLUNAS_RANKING)

      if (instituicaoId !== null) {
        consulta = consulta.eq('instituicao_id', instituicaoId)
      }

      const { data, error } = await consulta.order('xp', { ascending: false })

      if (error) {
        setAlunos([])
        setErro(true)
        return
      }

      const ranking = ((data ?? []) as AlunoRankingBase[]).map(
        (aluno, index) => ({
          ...aluno,
          rank: index + 1,
          trilhasConcluidas: aluno.trilhas_completas,
        })
      )

      setAlunos(ranking)
    } catch {
      setAlunos([])
      setErro(true)
    } finally {
      setCarregando(false)
    }
  }, [ehAdmin, instituicaoId])

  return {
    alunos,
    carregando,
    erro,
    porInstituicao,
    carregarRanking,
  }
}
