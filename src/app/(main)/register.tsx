import { Button } from "@/components/Button"
import { View, ScrollView, Text, TextInputProps, KeyboardAvoidingView } from "react-native"
import { useEffect, useRef, useState, type ComponentRef } from "react"
import { Input } from "@/components/Input"
import { PageCard } from "@/components/PageCard"
import { Select } from "@/components/Select"
import type { MaterialDesignIconsIconName } from "@react-native-vector-icons/material-design-icons"
import { useRegisterController } from "@/controllers/registerController"
import { RoleGate } from "@/components/RoleGate"
import type { AlunoInstituicao, GestorInstituicao, Instituicao } from "../../../types/User"

type Opcao = string | { label: string; value: string }

type Campo = {
    id: string
    label: string
    icon: MaterialDesignIconsIconName
    keyboardType?: TextInputProps["keyboardType"]
    placeholder?: string
    secureTextEntry?: boolean
    autoComplete?: TextInputProps["autoComplete"]
    autoCapitalize?: TextInputProps["autoCapitalize"]
    autoCorrect?: boolean
    options?: Opcao[]
    value?: string
    onChange?: (value: string) => void
}

type AbaId = "instituicao" | "gestor" | "aluno"

type Aba = {
    id: AbaId
    title: string
    icon: MaterialDesignIconsIconName
    campos: Campo[]
}

export default function RegisterScreen() {
    return (
        <RoleGate permitidos={['admin']} rota="/register">
            <Cadastro />
        </RoleGate>
    )
}

function Cadastro() {
    const [abaAtiva, setAbaAtiva] = useState<AbaId>("instituicao")
    const [instituicoes, setInstituicoes] = useState<Instituicao[]>([])
    const [gestores, setGestores] = useState<GestorInstituicao[]>([])
    const [alunos, setAlunos] = useState<AlunoInstituicao[]>([])
    const [keyboardOffset, setKeyboardOffset] = useState(0)
    const areaRef = useRef<ComponentRef<typeof View>>(null)

    const {
        erro,
        erroMessage,
        sucesso,
        sucessoMessage,
        inputNome,
        setInputNome,
        inputEmail,
        setInputEmail,
        inputSenha,
        setInputSenha,
        inputTipo,
        setInputTipo,
        inputInstituicaoId,
        setInputInstituicaoId,
        cadastrar,
        carregarDados,
        limparFormulario
    } = useRegisterController()

    useEffect(() => {
        let ativo = true

        carregarDados().then((dados) => {
            if (!ativo || !dados) {
                return
            }

            setInstituicoes(dados.instituicoes)
            setGestores(dados.gestores)
            setAlunos(dados.alunos)
        })

        return () => {
            ativo = false
        }
    }, [carregarDados])

    const opcoesInstituicoes: Opcao[] = instituicoes.map((instituicao) => ({
        label: instituicao.nome,
        value: String(instituicao.id),
    }))

    const abas: Aba[] = [
        {
            id: "instituicao", title: "Instituição", icon: "bank",
            campos: [
                { id: "nome", label: "Nome da Instituição", icon: "bank", keyboardType: "default", placeholder: "Ex: Colégio Maragames", value: inputNome, onChange: setInputNome },
                { id: "email", label: "E-mail", icon: "email-outline", keyboardType: "email-address", placeholder: "voce@exemplo.com", autoComplete: "email", value: inputEmail, onChange: setInputEmail },
                { id: "tipo", label: "Tipo", icon: "domain", placeholder: "Selecione o tipo de instituição", options: ["Ensino", "Empresa", "Órgão Público"], value: inputTipo, onChange: setInputTipo },
            ]
        },
        {
            id: "gestor", title: "Gestor", icon: "account-tie",
            campos: [
                { id: "nome", label: "Nome do Gestor", icon: "account-tie", keyboardType: "default", placeholder: "Ex: Maria Souza", value: inputNome, onChange: setInputNome },
                { id: "instituicao", label: "Instituição pertencente", icon: "domain", placeholder: "Selecione a instituição", options: opcoesInstituicoes, value: inputInstituicaoId, onChange: setInputInstituicaoId },
                { id: "email", label: "E-mail", icon: "email-outline", keyboardType: "email-address", placeholder: "voce@exemplo.com", autoComplete: "email", value: inputEmail, onChange: setInputEmail },
                { id: "senha", label: "Criar senha", icon: "key-outline", placeholder: "Digite a senha do gestor", secureTextEntry: true, autoComplete: "new-password", autoCapitalize: "none", autoCorrect: false, value: inputSenha, onChange: setInputSenha }
            ]
        },
        {
            id: "aluno", title: "Aluno", icon: "account-school",
            campos: [
                { id: "nome", label: "Nome do Aluno", icon: "account-school", keyboardType: "default", placeholder: "Ex: Maria Souza", value: inputNome, onChange: setInputNome },
                { id: "instituicao", label: "Instituição pertencente", icon: "domain", placeholder: "Selecione a instituição", options: opcoesInstituicoes, value: inputInstituicaoId, onChange: setInputInstituicaoId },
                { id: "email", label: "E-mail", icon: "email-outline", keyboardType: "email-address", placeholder: "voce@exemplo.com", autoComplete: "email", value: inputEmail, onChange: setInputEmail },
                { id: "senha", label: "Criar senha", icon: "key-outline", placeholder: "Digite a senha do aluno", secureTextEntry: true, autoComplete: "new-password", autoCapitalize: "none", autoCorrect: false, value: inputSenha, onChange: setInputSenha }
            ]
        },
    ]

    const abaAtivaInfo = abas.find((aba) => aba.id === abaAtiva)

    async function handleSubmit() {
        const emailsExistentes = [...instituicoes, ...gestores, ...alunos].map(
            (usuario) => usuario.email
        )
        const result = await cadastrar(abaAtiva, emailsExistentes)

        if (result.status !== 'sucesso') {
            return
        }

        if (result.role === 'instituicao') {
            setInstituicoes((prev) => [...prev, result.usuario])
        } else if (result.role === 'gestor') {
            setGestores((prev) => [...prev, result.usuario])
        } else {
            setAlunos((prev) => [...prev, result.usuario])
        }

        limparFormulario()
    }

    return (
        <View
            ref={areaRef}
            className="flex-1 bg-white dark:bg-slate-900"
            onLayout={() => {
                areaRef.current?.measureInWindow((_x, y) => setKeyboardOffset(y))
            }}
        >
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior="padding"
                keyboardVerticalOffset={keyboardOffset + 80}
            >
                <ScrollView
                    className="flex-1 bg-white dark:bg-slate-900 gap-3 pt-4 px-6"
                    contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View className="flex-grow gap-5">
                        <Text className="text-lg leading-6 text-slate-600 dark:text-slate-400">
                            Selecione o tipo de cadastro:
                        </Text>
                        <View className="flex-row h-10 justify-between bg-slate-100 dark:bg-slate-800 rounded-xl">
                            {abas.map((aba) => (
                                <View key={aba.id} className="w-1/3">
                                    <Button
                                        typeButton="tabs"
                                        title={aba.title}
                                        color='#334155'
                                        darkColor='white'
                                        icon={aba.icon}
                                        size={15}
                                        ativo={abaAtiva === aba.id}
                                        onPress={() => setAbaAtiva(aba.id)}
                                    />
                                </View>
                            ))}
                        </View>
                        <View key={abaAtiva} className="bg-white dark:bg-slate-900">
                            <PageCard
                                title={abaAtivaInfo ? `CADASTRAR ${abaAtivaInfo.title.replace("+ ", "").toUpperCase()}` : undefined}
                                icon="form-select"
                                footer={<Button onPress={handleSubmit} typeButton="default" title="Confirmar" icon="check" />}
                                footerClassName="mt-5"
                            >
                                {abaAtivaInfo && (
                                    <View className="flex-grow gap-5">
                                        {abaAtivaInfo.campos.map((campo, index) => {
                                            if (campo.options) {
                                                return (
                                                    <Select
                                                        key={campo.id}
                                                        icon={campo.icon}
                                                        size={20}
                                                        color="#94a3b8"
                                                        label={campo.label}
                                                        placeholder={campo.placeholder}
                                                        options={campo.options}
                                                        value={campo.value}
                                                        onChange={(value) => campo.onChange?.(value)}
                                                    />
                                                )
                                            }

                                            return (
                                                <Input
                                                    key={campo.id}
                                                    icon={campo.icon}
                                                    size={20}
                                                    color="#94a3b8"
                                                    label={campo.label}
                                                    placeholder={campo.placeholder}
                                                    keyboardType={campo.keyboardType}
                                                    secureTextEntry={campo.secureTextEntry}
                                                    autoComplete={campo.autoComplete}
                                                    value={campo.value}
                                                    onChangeText={campo.onChange}
                                                    autoCapitalize={campo.autoCapitalize ?? (campo.keyboardType === "email-address" ? "none" : undefined)}
                                                    autoCorrect={campo.autoCorrect}
                                                    returnKeyType={index === abaAtivaInfo.campos.length - 1 ? "done" : "next"}
                                                />
                                            )
                                        })}
                                    </View>
                                )}
                                {erro && <Text className='text-red-500 text-md font-semibold'>{erroMessage}</Text>}
                                {sucesso && <Text className='text-emerald-600 text-md font-semibold'>{sucessoMessage}</Text>}


                            </PageCard>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    )
}
