import { Card } from '@/components/Card';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, View, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useRankController } from '@/controllers/rankController';
import { RoleGate } from '@/components/RoleGate';
import { Pagination } from '@/components/Pagination';
import { useAuth } from '@/contexts/AuthContext';

const PAGE_SIZE = 6;

export default function RankScreen() {
    return (
        <RoleGate permitidos={['aluno', 'gestor', 'admin']} rota="/rank">
            <RankContent />
        </RoleGate>
    )
}

function RankContent() {
    const router = useRouter()
    const { usuario } = useAuth()
    const params = useLocalSearchParams<{ instituicaoId?: string }>()
    const instituicaoIdParam = params.instituicaoId ? Number(params.instituicaoId) : null
    const instituicaoId =
        instituicaoIdParam !== null && !Number.isNaN(instituicaoIdParam)
            ? instituicaoIdParam
            : null
    const { alunos, porInstituicao, carregarRanking } = useRankController(instituicaoId)
    const podeAbrirPerfil = usuario?.perfil !== 'aluno'

    useFocusEffect(
        useCallback(() => {
            carregarRanking()
        }, [carregarRanking])
    )

    const [page, setPage] = useState(1)
    const [search, setSearch] = useState('')
    const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)

    const alunosFiltrados = useMemo(() => {
        const query = search.toLowerCase().trim()
        if (!query) return alunos

        return alunos.filter((aluno) =>
            aluno.nome.toLowerCase().includes(query)
        )
    }, [alunos, search])

    const totalPages = Math.max(1, Math.ceil(alunosFiltrados.length / PAGE_SIZE))
    const paginaAtual = Math.min(page, totalPages)
    const alunosDaPagina = alunosFiltrados.slice((paginaAtual - 1) * PAGE_SIZE, paginaAtual * PAGE_SIZE)

    function handleSearch(text: string) {
        setSearch(text)
        setPage(1)
    }

    function changePage(nextPage: number) {
        setPage(Math.min(totalPages, Math.max(1, nextPage)))
        scrollRef.current?.scrollTo({ y: 0, animated: true })
    }

    return (
        <View className="flex-1 bg-white dark:bg-slate-900">
            <ScrollView
                ref={scrollRef}
                className="flex-1 bg-white dark:bg-slate-900 gap-3 px-6"
                showsVerticalScrollIndicator={false}
            >
                <View className='flex gap-3'>
                    <Input
                        size={22}
                        color="#94a3b8"
                        placeholder="Buscar por nome..."
                        value={search}
                        onChangeText={handleSearch}
                    />
                    <View className='flex-row justify-between items-center gap-2'>
                        <View className="flex-row justify-between items-center pb-2">
                            <Icon name="trophy" size={20} color="#facc15" darkColor="#facc15" />
                            <Text className='text-xl font-bold dark:text-slate-200'>
                                {porInstituicao ? 'CLASSIFICAÇÃO' : 'CLASSIFICAÇÃO GERAL'}
                            </Text>
                        </View>
                        <View />
                        <Text className='text-md font-bold dark:text-slate-400'>
                            {alunos.length} Estudantes
                        </Text>
                    </View>
                </View>
                <View className="gap-3 pb-2">

                    <View className="flex-row justify-between items-center">
                        {search.length > 0 && (
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => handleSearch('')}
                                className="min-h-11 justify-center"
                            >
                                <Text className="text-xs font-bold text-red-500">
                                    Limpar busca
                                </Text>
                            </Pressable>
                        )}
                    </View>
                </View>
                {alunosFiltrados.length === 0 ? (
                    <Text className="py-6 text-center text-sm font-semibold text-slate-600 dark:text-slate-400">
                        {alunos.length === 0
                            ? 'Nenhum estudante cadastrado.'
                            : `Nenhum estudante encontrado para "${search}".`}
                    </Text>
                ) : (
                    alunosDaPagina.map((aluno) => (
                        <Card
                            onPress={
                                podeAbrirPerfil
                                    ? () =>
                                        router.push({
                                            pathname: '/profile',
                                            params: { id: String(aluno.id) },
                                        })
                                    : undefined
                            }
                            typeCard="rank"
                            key={aluno.id}
                            nome={aluno.nome}
                            xp={aluno.xp}
                            nivel={aluno.nivel}
                            rank={aluno.rank}
                            trilhasConcluidas={aluno.trilhasConcluidas}
                        />
                    ))
                )}
                {alunosFiltrados.length > 0 && (
                    <Pagination page={paginaAtual} totalPages={totalPages} onPageChange={changePage} />
                )}
                <View className='mb-10' />
            </ScrollView>
        </View>
    )
}
